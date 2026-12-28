package com.talentra.portal.admin;

import com.talentra.portal.accounts.Account;
import com.talentra.portal.accounts.AccountRepository;
import com.talentra.portal.accounts.AccountRole;
import com.talentra.portal.companies.CompanyRepository;
import com.talentra.portal.jobs.JobRepository;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ContentReportService {
    private final AccountRepository accounts;
    private final JobRepository jobs;
    private final CompanyRepository companies;
    private final ContentReportRepository reports;
    private final AuditEventRepository audit;
    public ContentReportService(AccountRepository accounts, JobRepository jobs, CompanyRepository companies,
                                ContentReportRepository reports, AuditEventRepository audit) {
        this.accounts = accounts; this.jobs = jobs; this.companies = companies; this.reports = reports; this.audit = audit;
    }

    @Transactional
    public ReportResponse submit(UUID reporterId, ReportRequest request) {
        Account reporter = active(reporterId);
        boolean exists = switch (request.subjectType()) {
            case JOB -> jobs.existsById(request.subjectId());
            case COMPANY -> companies.existsById(request.subjectId());
            case ACCOUNT -> accounts.existsById(request.subjectId()) && !request.subjectId().equals(reporterId);
        };
        if (!exists) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Report subject not found");
        if (reports.existsByReporterIdAndSubjectTypeAndSubjectIdAndStatus(reporterId, request.subjectType(), request.subjectId(), ContentReportStatus.PENDING)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You already have a pending report for this item");
        }
        return ReportResponse.from(reports.save(new ContentReport(reporter, request.subjectType(), request.subjectId(), request.category(), request.details())));
    }

    @Transactional(readOnly = true)
    public List<ReportResponse> pending(UUID actorId) {
        requireAdmin(actorId);
        return reports.findByStatusOrderByCreatedAtAsc(ContentReportStatus.PENDING).stream().map(ReportResponse::from).toList();
    }

    @Transactional
    public ReportResponse review(UUID actorId, UUID reportId, ReviewRequest request) {
        Account actor = requireAdmin(actorId);
        if (request.status() == ContentReportStatus.PENDING) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose ACTIONED or DISMISSED");
        ContentReport report = reports.findById(reportId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Report not found"));
        if (report.getStatus() != ContentReportStatus.PENDING) throw new ResponseStatusException(HttpStatus.CONFLICT, "Report was already reviewed");
        report.review(actor, request.status(), request.note() == null || request.note().isBlank() ? null : request.note().trim());
        audit.save(new AuditEvent(actor, "CONTENT_REPORT_REVIEWED", report.getSubjectType().name(), report.getSubjectId(),
            "{\"reportId\":\"" + reportId + "\",\"status\":\"" + request.status() + "\"}"));
        return ReportResponse.from(report);
    }

    private Account active(UUID id) {
        return accounts.findById(id).filter(Account::isActive)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account is inactive or missing"));
    }
    private Account requireAdmin(UUID id) {
        return accounts.findById(id).filter(Account::isActive).filter(account -> account.getRole() == AccountRole.ADMIN)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Administrator access is required"));
    }

    public record ReportRequest(@NotNull ReportSubjectType subjectType, @NotNull UUID subjectId,
                                @NotNull ReportCategory category, @jakarta.validation.constraints.NotBlank @Size(max = 8000) String details) {}
    public record ReviewRequest(@NotNull ContentReportStatus status, @Size(max = 4000) String note) {}
    public record ReportResponse(UUID id, UUID reporterId, ReportSubjectType subjectType, UUID subjectId,
                                 ReportCategory category, String details, ContentReportStatus status,
                                 UUID reviewedById, String reviewNote, Instant createdAt, Instant reviewedAt) {
        static ReportResponse from(ContentReport report) {
            return new ReportResponse(report.getId(), report.getReporter().getId(), report.getSubjectType(), report.getSubjectId(),
                report.getCategory(), report.getDetails(), report.getStatus(),
                report.getReviewedBy() == null ? null : report.getReviewedBy().getId(), report.getReviewNote(), report.getCreatedAt(), report.getReviewedAt());
        }
    }
}
