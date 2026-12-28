package com.talentra.portal.jobs;

import com.talentra.portal.accounts.Account;
import com.talentra.portal.accounts.AccountRepository;
import com.talentra.portal.accounts.AccountRole;
import com.talentra.portal.companies.Company;
import com.talentra.portal.companies.CompanyRepository;
import com.talentra.portal.companies.CompanyMembershipRepository;
import com.talentra.portal.companies.CompanyPermission;
import com.talentra.portal.jobs.JobDtos.JobRequest;
import com.talentra.portal.jobs.JobDtos.JobResponse;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Set;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;

@Service
public class JobService {
    private static final Set<JobStatus> ACTIVE_DUPLICATE_STATUSES = Set.of(JobStatus.OPEN, JobStatus.DRAFT, JobStatus.PENDING_REVIEW);
    private final JobRepository jobs;
    private final CompanyRepository companies;
    private final AccountRepository accounts;
    private final CompanyMembershipRepository memberships;
    private final boolean moderationRequired;
    private final ApplicationEventPublisher events;

    public JobService(JobRepository jobs, CompanyRepository companies, AccountRepository accounts,
                      CompanyMembershipRepository memberships,
                      @Value("${app.jobs.require-moderation:false}") boolean moderationRequired,
                      ApplicationEventPublisher events) {
        this.jobs = jobs;
        this.companies = companies;
        this.accounts = accounts;
        this.memberships = memberships;
        this.moderationRequired = moderationRequired;
        this.events = events;
    }

    @Transactional(readOnly = true)
    public Page<JobResponse> discover(String q, String country, String city, String currency, BigDecimal salaryMin,
                                      BigDecimal salaryMax, EmploymentType employmentType, WorkMode workMode,
                                      String skills, int page, int size, String sortBy, String direction) {
        return discover(q, country, city, currency, salaryMin, salaryMax, employmentType, workMode, skills,
            null, null, page, size, sortBy, direction);
    }

    @Transactional(readOnly = true)
    public Page<JobResponse> discover(String q, String country, String city, String currency, BigDecimal salaryMin,
                                      BigDecimal salaryMax, EmploymentType employmentType, WorkMode workMode,
                                      String skills, Short experienceMin, Short experienceMax,
                                      int page, int size, String sortBy, String direction) {
        if (page < 0 || size < 1 || size > 100) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Page must be non-negative and size must be between 1 and 100");
        if ((experienceMin != null && experienceMin < 0) || (experienceMax != null && experienceMax < 0)
            || (experienceMin != null && experienceMax != null && experienceMin > experienceMax)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Experience range must be non-negative and minimum must not exceed maximum");
        }
        String sortField = switch (sortBy == null ? "date" : sortBy) {
            case "title" -> "title";
            case "salary" -> "salaryMin";
            default -> "createdAt";
        };
        Sort.Direction sortDirection = "asc".equalsIgnoreCase(direction) ? Sort.Direction.ASC : Sort.Direction.DESC;
        List<String> skillList = skills == null || skills.isBlank() ? List.of()
            : Arrays.stream(skills.split(",")).map(String::trim).filter(value -> !value.isBlank()).distinct().toList();
        Specification<JobPosting> filter = JobSpecifications.discover(q, country, city, currency, salaryMin, salaryMax, employmentType, workMode, skillList);
        if (experienceMin != null || experienceMax != null) filter = filter.and((root, query, builder) ->
            builder.or(builder.isNotNull(root.get("experienceMinYears")), builder.isNotNull(root.get("experienceMaxYears"))));
        if (experienceMin != null) filter = filter.and((root, query, builder) -> builder.or(
            builder.isNull(root.get("experienceMaxYears")), builder.greaterThanOrEqualTo(root.get("experienceMaxYears"), experienceMin)));
        if (experienceMax != null) filter = filter.and((root, query, builder) -> builder.or(
            builder.isNull(root.get("experienceMinYears")), builder.lessThanOrEqualTo(root.get("experienceMinYears"), experienceMax)));
        return jobs.findAll(filter, PageRequest.of(page, size, Sort.by(sortDirection, sortField))).map(JobResponse::from);
    }

    @Transactional(readOnly = true)
    public JobResponse get(UUID id) {
        JobPosting job = jobs.findById(id).filter(this::currentlyOpen)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Job not found"));
        return JobResponse.from(job);
    }

    @Transactional(readOnly = true)
    public List<JobSuggestion> suggest(String query, int limit) {
        if (query == null || query.isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A search prefix is required");
        if (limit < 1 || limit > 20) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Limit must be between 1 and 20");
        String prefix = query.trim().toLowerCase(java.util.Locale.ROOT);
        var found = discover(query, null, null, null, null, null, null, null, null, 0, 100, "date", "desc").getContent();
        java.util.Map<String, JobSuggestion> suggestions = new java.util.LinkedHashMap<>();
        for (JobResponse job : found) {
            addSuggestion(suggestions, "ROLE", job.title(), prefix);
            addSuggestion(suggestions, "COMPANY", job.company().name(), prefix);
            addSuggestion(suggestions, "LOCATION", job.city(), prefix);
            if (suggestions.size() >= limit * 3) break;
        }
        return suggestions.values().stream().limit(limit).toList();
    }

    private static void addSuggestion(java.util.Map<String, JobSuggestion> suggestions, String type, String value, String prefix) {
        if (value == null || value.isBlank() || !value.toLowerCase(java.util.Locale.ROOT).contains(prefix)) return;
        String key = type + ":" + value.toLowerCase(java.util.Locale.ROOT);
        suggestions.putIfAbsent(key, new JobSuggestion(type, value));
    }

    @Transactional
    public JobResponse create(UUID accountId, JobRequest request) {
        Account recruiter = account(accountId);
        Company company = companies.findById(request.companyId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Company not found"));
        requireCompanyAccess(recruiter, company);
        validateSalaryAndExperience(request);
        JobPosting job = new JobPosting(company, recruiter, request.title(), request.description(), request.responsibilities(),
            request.city(), request.region(), request.country(), request.currency(), request.salaryMin(), request.salaryMax(),
            request.experienceMinYears(), request.experienceMaxYears(), request.employmentType(), request.workMode(),
            request.expiresAt(), request.requiredSkills());
        validateScreeningQuestions(request.screeningQuestions());
        job.replaceScreeningQuestions(request.screeningQuestions());
        if (moderationRequired) job.setStatus(JobStatus.PENDING_REVIEW);
        String duplicateKey = duplicateKey(company.getId(), request.title(), request.city(), request.country());
        if (jobs.existsByDuplicateKeyAndStatusIn(duplicateKey, ACTIVE_DUPLICATE_STATUSES)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An active job with this title and location already exists for this company");
        }
        job.setDuplicateKey(duplicateKey);
        validateExpiration(request.expiresAt());
        JobPosting saved = jobs.save(job);
        if (saved.getStatus() == JobStatus.OPEN) events.publishEvent(new JobCreatedEvent(saved.getId()));
        return JobResponse.from(saved);
    }

    @Transactional
    public JobResponse update(UUID accountId, UUID jobId, JobRequest request) {
        Account recruiter = account(accountId);
        JobPosting job = jobs.findById(jobId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Job not found"));
        requireJobAccess(recruiter, job);
        if (!job.getCompany().getId().equals(request.companyId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A job cannot be moved to another company");
        }
        validateSalaryAndExperience(request);
        validateExpiration(request.expiresAt());
        job.update(request.title(), request.description(), request.responsibilities(), request.city(), request.region(),
            request.country(), request.currency(), request.salaryMin(), request.salaryMax(), request.experienceMinYears(),
            request.experienceMaxYears(), request.employmentType(), request.workMode(), request.expiresAt(), request.requiredSkills());
        if (request.screeningQuestions() != null) {
            validateScreeningQuestions(request.screeningQuestions());
            job.replaceScreeningQuestions(request.screeningQuestions());
        }
        String duplicateKey = duplicateKey(job.getCompany().getId(), request.title(), request.city(), request.country());
        if (jobs.existsByDuplicateKeyAndIdNotAndStatusIn(duplicateKey, jobId, ACTIVE_DUPLICATE_STATUSES)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An active job with this title and location already exists for this company");
        }
        job.setDuplicateKey(duplicateKey);
        return JobResponse.from(job);
    }

    @Transactional
    public void close(UUID accountId, UUID jobId) {
        Account recruiter = account(accountId);
        JobPosting job = jobs.findById(jobId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Job not found"));
        requireJobAccess(recruiter, job);
        job.setStatus(JobStatus.CLOSED);
    }

    @Transactional(readOnly = true)
    public List<JobDtos.JobResponse> moderationQueue() {
        return jobs.findByStatusOrderByCreatedAtDesc(JobStatus.PENDING_REVIEW).stream().map(JobDtos.JobResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public long jobCount(JobStatus status) { return jobs.countByStatus(status); }

    @Transactional
    public JobDtos.JobResponse moderate(UUID jobId, JobStatus status, String note) {
        if (status != JobStatus.OPEN && status != JobStatus.REJECTED && status != JobStatus.CLOSED) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Moderation status must be OPEN, REJECTED, or CLOSED");
        }
        JobPosting job = jobs.findById(jobId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Job not found"));
        if (job.getStatus() != JobStatus.PENDING_REVIEW) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only pending jobs can be moderated");
        }
        job.setStatus(status);
        job.setModerationNote(note == null || note.isBlank() ? null : note.trim());
        if (status == JobStatus.OPEN) events.publishEvent(new JobCreatedEvent(job.getId()));
        return JobDtos.JobResponse.from(job);
    }

    private Account account(UUID id) {
        return accounts.findById(id).filter(Account::isActive)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account is inactive or missing"));
    }

    private void requireCompanyAccess(Account account, Company company) {
        boolean canManage = memberships.findByCompanyIdAndAccountId(company.getId(), account.getId())
            .map(membership -> membership.getPermission() == CompanyPermission.OWNER || membership.getPermission() == CompanyPermission.RECRUITER)
            .orElse(false);
        if (account.getRole() != AccountRole.ADMIN && !canManage) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not manage this company");
        }
    }

    private void requireJobAccess(Account account, JobPosting job) {
        boolean memberCanManage = memberships.findByCompanyIdAndAccountId(job.getCompany().getId(), account.getId())
            .map(membership -> membership.getPermission() == CompanyPermission.OWNER || membership.getPermission() == CompanyPermission.RECRUITER)
            .orElse(false);
        if (account.getRole() != AccountRole.ADMIN && !job.getRecruiter().getId().equals(account.getId()) && !memberCanManage) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not manage this job");
        }
    }

    private static void validateSalaryAndExperience(JobRequest request) {
        if (request.salaryMin() != null && request.salaryMax() != null && request.salaryMin().compareTo(request.salaryMax()) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Minimum salary must not exceed maximum salary");
        }
        if (request.experienceMinYears() != null && request.experienceMaxYears() != null
            && request.experienceMinYears() > request.experienceMaxYears()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Minimum experience must not exceed maximum experience");
        }
    }

    private static void validateExpiration(Instant expiresAt) {
        if (expiresAt != null && !expiresAt.isAfter(Instant.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Job expiration must be in the future");
        }
    }

    private static void validateScreeningQuestions(List<JobDtos.ScreeningQuestionRequest> questions) {
        if (questions == null) return;
        for (JobDtos.ScreeningQuestionRequest question : questions) {
            List<String> options = question.options() == null ? List.of() : question.options();
            if (question.answerType() == ScreeningQuestionType.SINGLE_CHOICE) {
                if (options.size() < 2 || options.stream().map(value -> value.trim().toLowerCase(java.util.Locale.ROOT)).distinct().count() != options.size()) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Single-choice questions need at least two unique options");
                }
            } else if (!options.isEmpty()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only single-choice questions can include options");
            }
        }
    }

    private static String duplicateKey(UUID companyId, String title, String city, String country) {
        String normalized = companyId.toString().toLowerCase(java.util.Locale.ROOT) + "|" + title.trim().toLowerCase(java.util.Locale.ROOT)
            + "|" + (city == null ? "" : city.trim().toLowerCase(java.util.Locale.ROOT)) + "|" + country.trim().toLowerCase(java.util.Locale.ROOT);
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("MD5").digest(normalized.getBytes(StandardCharsets.UTF_8))); }
        catch (java.security.NoSuchAlgorithmException exception) { throw new IllegalStateException("MD5 is unavailable", exception); }
    }

    private boolean currentlyOpen(JobPosting job) {
        return job.getStatus() == JobStatus.OPEN && (job.getExpiresAt() == null || job.getExpiresAt().isAfter(Instant.now()));
    }
    public record JobSuggestion(String type, String value) {}
}
