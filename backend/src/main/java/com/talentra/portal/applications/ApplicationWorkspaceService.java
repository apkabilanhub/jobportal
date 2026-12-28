package com.talentra.portal.applications;

import com.talentra.portal.accounts.Account;
import com.talentra.portal.accounts.AccountRepository;
import com.talentra.portal.accounts.AccountRole;
import com.talentra.portal.companies.CompanyMembershipRepository;
import com.talentra.portal.companies.CompanyPermission;
import com.talentra.portal.notifications.NotificationService;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ApplicationWorkspaceService {
    private final AccountRepository accounts;
    private final ApplicationRepository applications;
    private final CompanyMembershipRepository memberships;
    private final ApplicationMessageRepository messages;
    private final RecruiterShortlistRepository shortlists;
    private final NotificationService notifications;
    private final ApplicationHistoryStore history;

    public ApplicationWorkspaceService(AccountRepository accounts, ApplicationRepository applications,
        CompanyMembershipRepository memberships, ApplicationMessageRepository messages,
        RecruiterShortlistRepository shortlists, NotificationService notifications, ApplicationHistoryStore history) {
        this.accounts = accounts; this.applications = applications; this.memberships = memberships;
        this.messages = messages; this.shortlists = shortlists; this.notifications = notifications;
        this.history = history;
    }

    @Transactional(readOnly = true)
    public List<ApplicationHistoryStore.Event> timeline(UUID accountId, UUID applicationId) {
        applicationFor(active(accountId), applicationId);
        return history.list(applicationId);
    }

    @Transactional(readOnly = true)
    public List<MessageResponse> thread(UUID accountId, UUID applicationId) {
        applicationFor(active(accountId), applicationId);
        return messages.findByApplicationIdOrderByCreatedAtAscIdAsc(applicationId).stream().map(MessageResponse::from).toList();
    }

    @Transactional
    public MessageResponse send(UUID accountId, UUID applicationId, String text) {
        Account sender = active(accountId);
        JobApplication application = applicationFor(sender, applicationId);
        if (text == null || text.isBlank() || text.trim().length() > 3000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a message of up to 3000 characters");
        }
        ApplicationMessage message = messages.save(new ApplicationMessage(application, sender, text.trim()));
        Account recipient = sender.getRole() == AccountRole.CANDIDATE ? application.getJob().getRecruiter() : application.getCandidate();
        notifications.applicationMessage(recipient, application);
        return MessageResponse.from(message);
    }

    @Transactional(readOnly = true)
    public List<UUID> shortlist(UUID accountId) {
        recruiter(accountId);
        return shortlists.findByRecruiterIdOrderByCreatedAtDesc(accountId).stream().map(row -> row.getApplication().getId()).toList();
    }

    @Transactional
    public void setShortlist(UUID accountId, UUID applicationId, boolean saved) {
        Account recruiter = recruiter(accountId);
        JobApplication application = applicationFor(recruiter, applicationId);
        var existing = shortlists.findByRecruiterIdAndApplicationId(accountId, applicationId);
        if (saved && existing.isEmpty()) shortlists.save(new RecruiterShortlist(recruiter, application));
        if (!saved) existing.ifPresent(shortlists::delete);
    }

    private Account active(UUID id) {
        return accounts.findById(id).filter(Account::isActive)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account is inactive or missing"));
    }

    private Account recruiter(UUID id) {
        Account account = active(id);
        if (account.getRole() != AccountRole.RECRUITER) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Recruiter access is required");
        return account;
    }

    private JobApplication applicationFor(Account account, UUID id) {
        JobApplication application = applications.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Application not found"));
        if (account.getRole() == AccountRole.CANDIDATE && application.getCandidate().getId().equals(account.getId())) return application;
        if (account.getRole() == AccountRole.RECRUITER) {
            boolean direct = application.getJob().getRecruiter().getId().equals(account.getId());
            boolean member = memberships.findByCompanyIdAndAccountId(application.getJob().getCompany().getId(), account.getId())
                .map(value -> value.getPermission() == CompanyPermission.OWNER || value.getPermission() == CompanyPermission.RECRUITER).orElse(false);
            if (direct || member) return application;
        }
        throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Application not found");
    }

    public record MessageResponse(UUID id, UUID senderId, String senderName, String messageText, Instant createdAt) {
        static MessageResponse from(ApplicationMessage message) {
            return new MessageResponse(message.getId(), message.getSender().getId(), message.getSender().getFullName(),
                message.getMessageText(), message.getCreatedAt());
        }
    }
}
