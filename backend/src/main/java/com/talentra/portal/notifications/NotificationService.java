package com.talentra.portal.notifications;

import com.talentra.portal.accounts.Account;
import com.talentra.portal.accounts.AccountRepository;
import com.talentra.portal.accounts.MailDeliveryService;
import com.talentra.portal.applications.ApplicationStatus;
import com.talentra.portal.applications.JobApplication;
import com.talentra.portal.applications.ApplicationRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class NotificationService {
    private final NotificationRepository notifications;
    private final NotificationPreferenceRepository preferences;
    private final AccountRepository accounts;
    private final ApplicationRepository applications;
    private final MailDeliveryService mail;
    public NotificationService(NotificationRepository notifications, NotificationPreferenceRepository preferences,
                               AccountRepository accounts, ApplicationRepository applications, MailDeliveryService mail) {
        this.notifications = notifications;
        this.preferences = preferences;
        this.accounts = accounts;
        this.applications = applications;
        this.mail = mail;
    }

    @Transactional(readOnly = true)
    public List<NotificationResponse> list(UUID accountId) {
        activeAccount(accountId);
        return notifications.findTop100ByAccountIdOrderByCreatedAtDesc(accountId).stream().map(NotificationResponse::from).toList();
    }

    @Transactional
    public NotificationResponse markRead(UUID accountId, UUID notificationId) {
        activeAccount(accountId);
        UserNotification notification = notifications.findByIdAndAccountId(notificationId, accountId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Notification not found"));
        notification.markRead();
        return NotificationResponse.from(notification);
    }

    @Transactional(readOnly = true)
    public PreferenceResponse getPreferences(UUID accountId) {
        Account account = activeAccount(accountId);
        return PreferenceResponse.from(preferences.findById(accountId).orElseGet(() -> new NotificationPreference(account)));
    }

    @Transactional
    public PreferenceResponse updatePreferences(UUID accountId, PreferenceRequest request) {
        Account account = activeAccount(accountId);
        NotificationPreference preference = preferences.findById(accountId).orElseGet(() -> new NotificationPreference(account));
        preference.update(request.emailEnabled(), request.inAppEnabled(), request.applicationUpdates(),
            request.jobAlerts(), request.interviewReminders());
        return PreferenceResponse.from(preferences.save(preference));
    }

    @Transactional
    public void applicationSubmitted(JobApplication application) {
        Account recruiter = application.getJob().getRecruiter();
        publish(recruiter, "APPLICATION_SUBMITTED", "New application received",
            application.getCandidate().getFullName() + " applied for " + application.getJob().getTitle(), application);
    }

    @Transactional
    public void applicationStatusChanged(JobApplication application) {
        publish(application.getCandidate(), "APPLICATION_STATUS", "Application update",
            application.getJob().getTitle() + " is now " + application.getStatus().name().toLowerCase().replace('_', ' '), application);
    }

    @Transactional
    public void applicationMessage(Account recipient, JobApplication application) {
        publish(recipient, "APPLICATION_MESSAGE", "New application message", application.getJob().getTitle(), application);
    }

    @Transactional
    public void interviewScheduled(JobApplication application, String details) {
        publish(application.getCandidate(), "INTERVIEW_SCHEDULED", "Interview scheduled", details, application);
    }

    @Transactional
    public void interviewReminder(Account account, JobApplication application, String details) {
        publish(account, "INTERVIEW_REMINDER", "Interview reminder", details, application);
    }

    @Transactional
    public void jobAlert(com.talentra.portal.accounts.Account account, String details) {
        jobAlert(account, details, true);
    }

    @Transactional
    public void jobAlert(com.talentra.portal.accounts.Account account, String details, boolean notifyEmail) {
        publish(account, "JOB_ALERT", "A job matches your saved search", details, null, notifyEmail);
    }

    private void publish(Account account, String type, String title, String message, JobApplication application) {
        publish(account, type, title, message, application, true);
    }

    private void publish(Account account, String type, String title, String message, JobApplication application, boolean notifyEmail) {
        if (!account.isActive()) return;
        NotificationPreference preference = preferences.findById(account.getId()).orElse(null);
        boolean isJobAlert = "JOB_ALERT".equals(type);
        boolean isInterview = type.startsWith("INTERVIEW_");
        boolean enabled = preference == null || (preference.isInAppEnabled()
            && (isJobAlert ? preference.isJobAlerts() : isInterview ? preference.isInterviewReminders() : preference.isApplicationUpdates()));
        if (enabled) notifications.save(new UserNotification(account, type, title, message, application));
        boolean emailEnabled = preference == null || preference.isEmailEnabled();
        if (notifyEmail && emailEnabled && (preference == null || (isJobAlert ? preference.isJobAlerts()
            : isInterview ? preference.isInterviewReminders() : preference.isApplicationUpdates()))) {
            mail.sendIfEnabled(account.getEmail(), title, message);
        }
    }

    private Account activeAccount(UUID id) {
        return accounts.findById(id).filter(Account::isActive)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account is inactive or missing"));
    }

    public record NotificationResponse(UUID id, String type, String title, String message, UUID applicationId,
                                       Instant readAt, Instant createdAt) {
        static NotificationResponse from(UserNotification item) {
            return new NotificationResponse(item.getId(), item.getNotificationType(), item.getTitle(), item.getMessage(),
                item.getRelatedApplicationId(), item.getReadAt(), item.getCreatedAt());
        }
    }
    public record PreferenceRequest(@NotNull Boolean emailEnabled, @NotNull Boolean inAppEnabled,
                                    @NotNull Boolean applicationUpdates, @NotNull Boolean jobAlerts,
                                    @NotNull Boolean interviewReminders) {}
    public record PreferenceResponse(UUID accountId, boolean emailEnabled, boolean inAppEnabled,
                                     boolean applicationUpdates, boolean jobAlerts, boolean interviewReminders) {
        static PreferenceResponse from(NotificationPreference preference) {
            return new PreferenceResponse(preference.getAccountId(), preference.isEmailEnabled(), preference.isInAppEnabled(),
                preference.isApplicationUpdates(), preference.isJobAlerts(), preference.isInterviewReminders());
        }
    }
}
