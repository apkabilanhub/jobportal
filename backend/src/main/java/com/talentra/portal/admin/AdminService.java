package com.talentra.portal.admin;

import com.talentra.portal.accounts.Account;
import com.talentra.portal.accounts.AccountRepository;
import com.talentra.portal.accounts.AccountRole;
import com.talentra.portal.applications.ApplicationRepository;
import com.talentra.portal.applications.ApplicationStatus;
import com.talentra.portal.accounts.AuthDtos.UserSummary;
import com.talentra.portal.accounts.RefreshSessionRepository;
import com.talentra.portal.companies.CompanyDtos.CompanyResponse;
import com.talentra.portal.companies.CompanyService;
import com.talentra.portal.companies.CompanyRepository;
import com.talentra.portal.companies.CompanyService.ReviewResponse;
import com.talentra.portal.companies.ReviewStatus;
import com.talentra.portal.jobs.JobDtos.JobResponse;
import com.talentra.portal.jobs.JobService;
import com.talentra.portal.jobs.JobStatus;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AdminService {
    private final AccountRepository accounts;
    private final RefreshSessionRepository sessions;
    private final JobService jobs;
    private final CompanyService companies;
    private final AuditEventRepository audit;
    private final ApplicationRepository applications;
    private final ContentReportRepository reports;
    private final CompanyRepository companyRepository;
    public AdminService(AccountRepository accounts, RefreshSessionRepository sessions, JobService jobs,
                        CompanyService companies, AuditEventRepository audit, ApplicationRepository applications,
                        ContentReportRepository reports, CompanyRepository companyRepository) {
        this.accounts = accounts; this.sessions = sessions; this.jobs = jobs; this.companies = companies;
        this.audit = audit; this.applications = applications; this.reports = reports;
        this.companyRepository = companyRepository;
    }

    @Transactional(readOnly = true)
    public PlatformOverview overview() {
        return new PlatformOverview(accounts.count(), accounts.countByActiveTrue(), accounts.countByRole(AccountRole.CANDIDATE),
            accounts.countByRole(AccountRole.RECRUITER), accounts.countByRole(AccountRole.ADMIN), companyRepository.count(),
            companyRepository.countByVerified(true), jobsCount(JobStatus.OPEN), jobsCount(JobStatus.PENDING_REVIEW),
            jobsCount(JobStatus.CLOSED), jobsCount(JobStatus.REJECTED), applications.count(),
            applications.countByStatus(ApplicationStatus.SUBMITTED), applications.countByStatus(ApplicationStatus.IN_REVIEW),
            applications.countByStatus(ApplicationStatus.SHORTLISTED), applications.countByStatus(ApplicationStatus.INTERVIEW),
            applications.countByStatus(ApplicationStatus.OFFERED), applications.countByStatus(ApplicationStatus.REJECTED),
            reports.countByStatus(ContentReportStatus.PENDING));
    }

    private long jobsCount(JobStatus status) { return switch (status) {
        case OPEN, PENDING_REVIEW, CLOSED, REJECTED -> jobs.jobCount(status);
        default -> 0;
    }; }

    @Transactional(readOnly = true)
    public List<UserSummary> users() {
        return accounts.findTop500ByOrderByCreatedAtDesc().stream().map(UserSummary::from).toList();
    }

    @Transactional
    public UserSummary activation(UUID actorId, UUID accountId, boolean active) {
        Account actor = admin(actorId);
        Account target = accounts.findById(accountId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));
        if (target.getRole() == AccountRole.ADMIN && !active) {
            long activeAdmins = accounts.findAll().stream().filter(user -> user.getRole() == AccountRole.ADMIN && user.isActive()).count();
            if (activeAdmins <= 1) throw new ResponseStatusException(HttpStatus.CONFLICT, "The last active administrator cannot be disabled");
        }
        target.setActive(active);
        if (!active) sessions.revokeActiveByAccountId(accountId, Instant.now());
        audit.save(new AuditEvent(actor, active ? "ACCOUNT_ACTIVATED" : "ACCOUNT_DEACTIVATED", "ACCOUNT", accountId,
            "{\"active\":" + active + "}"));
        return UserSummary.from(target);
    }

    @Transactional(readOnly = true)
    public List<JobResponse> pendingJobs() { return jobs.moderationQueue(); }

    @Transactional
    public JobResponse moderateJob(UUID actorId, UUID jobId, JobModerationRequest request) {
        Account actor = admin(actorId);
        JobResponse response = jobs.moderate(jobId, request.status(), request.note());
        audit.save(new AuditEvent(actor, "JOB_MODERATED", "JOB", jobId,
            "{\"status\":\"" + request.status() + "\"}"));
        return response;
    }

    @Transactional
    public CompanyResponse verifyCompany(UUID actorId, UUID companyId, boolean verified) {
        Account actor = admin(actorId);
        CompanyResponse response = companies.setVerified(companyId, verified);
        audit.save(new AuditEvent(actor, verified ? "COMPANY_VERIFIED" : "COMPANY_UNVERIFIED", "COMPANY", companyId, "{}"));
        return response;
    }

    @Transactional(readOnly = true)
    public List<ReviewResponse> pendingReviews() { return companies.pendingReviews(); }

    @Transactional
    public ReviewResponse moderateReview(UUID actorId, UUID reviewId, ReviewModerationRequest request) {
        Account actor = admin(actorId);
        if (request.status() != ReviewStatus.PUBLISHED && request.status() != ReviewStatus.REJECTED && request.status() != ReviewStatus.HIDDEN) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Moderation status must be PUBLISHED, REJECTED, or HIDDEN");
        }
        ReviewResponse response = companies.moderateReview(reviewId, request.status(), request.note());
        audit.save(new AuditEvent(actor, "REVIEW_MODERATED", "COMPANY_REVIEW", reviewId,
            "{\"status\":\"" + request.status() + "\"}"));
        return response;
    }

    @Transactional(readOnly = true)
    public List<AuditResponse> auditLog() {
        return audit.findTop200ByOrderByCreatedAtDesc().stream()
            .map(event -> new AuditResponse(event.getId(), event.getActor() == null ? null : event.getActor().getId(),
                event.getAction(), event.getEntityType(), event.getEntityId(), event.getDetails(), event.getCreatedAt()))
            .toList();
    }

    private Account admin(UUID id) {
        return accounts.findById(id).filter(Account::isActive).filter(account -> account.getRole() == AccountRole.ADMIN)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Administrator access is required"));
    }

    public record ActivationRequest(boolean active) {}
    public record PlatformOverview(long totalAccounts, long activeAccounts, long candidates, long recruiters, long administrators,
                                   long companies, long verifiedCompanies, long openJobs, long pendingJobs, long closedJobs,
                                   long rejectedJobs, long applications, long submittedApplications, long inReviewApplications,
                                   long shortlistedApplications, long interviewApplications, long offers, long rejectedApplications,
                                   long pendingReports) {}
    public record JobModerationRequest(@jakarta.validation.constraints.NotNull JobStatus status,
                                       @jakarta.validation.constraints.Size(max = 4000) String note) {}
    public record ReviewModerationRequest(@jakarta.validation.constraints.NotNull ReviewStatus status,
                                          @jakarta.validation.constraints.Size(max = 4000) String note) {}
    public record AuditResponse(UUID id, UUID actorId, String action, String entityType, UUID entityId,
                                String details, Instant createdAt) {}
}
