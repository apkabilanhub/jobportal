package com.talentra.portal.applications;

import com.talentra.portal.accounts.Account;
import com.talentra.portal.accounts.AccountRepository;
import com.talentra.portal.accounts.AccountRole;
import com.talentra.portal.companies.CompanyMembershipRepository;
import com.talentra.portal.companies.CompanyPermission;
import com.talentra.portal.applications.ApplicationDtos.ApplicationResponse;
import com.talentra.portal.applications.ApplicationDtos.ApplyRequest;
import com.talentra.portal.applications.ApplicationDtos.StatusRequest;
import com.talentra.portal.jobs.JobPosting;
import com.talentra.portal.jobs.JobRepository;
import com.talentra.portal.jobs.JobStatus;
import com.talentra.portal.jobs.JobScreeningQuestion;
import com.talentra.portal.jobs.ScreeningQuestionType;
import com.talentra.portal.notifications.NotificationService;
import com.talentra.portal.resumes.ResumeRepository;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ApplicationService {
    private static final Set<ApplicationStatus> FINAL_STATUSES = Set.of(
        ApplicationStatus.OFFERED, ApplicationStatus.REJECTED, ApplicationStatus.WITHDRAWN
    );
    private static final Map<ApplicationStatus, Set<ApplicationStatus>> ALLOWED_TRANSITIONS = Map.of(
        ApplicationStatus.SUBMITTED, Set.of(ApplicationStatus.IN_REVIEW, ApplicationStatus.SHORTLISTED, ApplicationStatus.INTERVIEW, ApplicationStatus.REJECTED),
        ApplicationStatus.IN_REVIEW, Set.of(ApplicationStatus.SHORTLISTED, ApplicationStatus.INTERVIEW, ApplicationStatus.OFFERED, ApplicationStatus.REJECTED),
        ApplicationStatus.SHORTLISTED, Set.of(ApplicationStatus.INTERVIEW, ApplicationStatus.OFFERED, ApplicationStatus.REJECTED),
        ApplicationStatus.INTERVIEW, Set.of(ApplicationStatus.OFFERED, ApplicationStatus.REJECTED)
    );
    private final ApplicationRepository applications;
    private final JobRepository jobs;
    private final AccountRepository accounts;
    private final NotificationService notifications;
    private final CompanyMembershipRepository memberships;
    private final ApplicationHistoryStore history;
    private final ResumeRepository resumes;

    public ApplicationService(ApplicationRepository applications, JobRepository jobs, AccountRepository accounts,
                              NotificationService notifications, CompanyMembershipRepository memberships, ApplicationHistoryStore history,
                              ResumeRepository resumes) {
        this.applications = applications;
        this.jobs = jobs;
        this.accounts = accounts;
        this.notifications = notifications;
        this.memberships = memberships;
        this.history = history;
        this.resumes = resumes;
    }

    @Transactional
    public ApplicationResponse apply(UUID candidateId, UUID jobId, ApplyRequest request) {
        Account candidate = activeAccount(candidateId);
        requireRole(candidate, AccountRole.CANDIDATE);
        JobPosting job = jobs.findById(jobId).filter(found -> found.getStatus() == JobStatus.OPEN
                && (found.getExpiresAt() == null || found.getExpiresAt().isAfter(Instant.now())))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Open job not found"));
        if (job.getApplyUrl() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Apply through the employer's listing");
        }
        if (applications.existsByJobIdAndCandidateId(jobId, candidateId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You have already applied to this job");
        }
        Map<UUID, String> suppliedAnswers = validateScreeningAnswers(job.getScreeningQuestions(), request.answers());
        JobApplication application = new JobApplication(job, candidate, request.coverLetter());
        if (request.resumeId() != null) {
            var resume = resumes.findByIdAndDeletedAtIsNull(request.resumeId())
                .filter(item -> item.getAccount().getId().equals(candidateId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resume not found"));
            application.setResume(resume);
        }
        for (JobScreeningQuestion question : job.getScreeningQuestions()) {
            String answer = suppliedAnswers.get(question.getId());
            if (answer != null && !answer.isBlank()) application.addScreeningAnswer(question, answer);
        }
        applications.saveAndFlush(application);
        history.append(application.getId(), null, ApplicationStatus.SUBMITTED);
        notifications.applicationSubmitted(application);
        return ApplicationResponse.from(application);
    }

    @Transactional(readOnly = true)
    public List<ApplicationResponse> list(UUID accountId) {
        Account account = activeAccount(accountId);
        List<JobApplication> result = switch (account.getRole()) {
            case CANDIDATE -> applications.findByCandidateIdOrderByAppliedAtDesc(accountId);
            case RECRUITER -> recruiterApplications(accountId);
            case ADMIN -> applications.findAllByOrderByAppliedAtDesc();
        };
        return result.stream().map(ApplicationResponse::from).toList();
    }

    @Transactional
    public ApplicationResponse updateStatus(UUID accountId, UUID applicationId, StatusRequest request) {
        Account account = activeAccount(accountId);
        if (account.getRole() != AccountRole.RECRUITER && account.getRole() != AccountRole.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Recruiter access is required");
        }
        JobApplication application = applications.findById(applicationId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Application not found"));
        if (account.getRole() != AccountRole.ADMIN && !canManage(accountId, application.getJob())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not manage this application");
        }
        if (request.status() == ApplicationStatus.WITHDRAWN) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Candidates withdraw their own applications");
        }
        if (application.getStatus() == ApplicationStatus.WITHDRAWN) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A withdrawn application cannot be changed");
        }
        if (!ALLOWED_TRANSITIONS.getOrDefault(application.getStatus(), Set.of()).contains(request.status())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This application status transition is not allowed");
        }
        ApplicationStatus previous = application.getStatus();
        application.setStatus(request.status());
        history.append(application.getId(), previous, request.status());
        application.setDecisionNote(request.note() == null || request.note().isBlank() ? null : request.note().trim());
        notifications.applicationStatusChanged(application);
        return ApplicationResponse.from(application);
    }

    @Transactional
    public ApplicationResponse withdraw(UUID candidateId, UUID applicationId) {
        Account candidate = activeAccount(candidateId);
        requireRole(candidate, AccountRole.CANDIDATE);
        JobApplication application = applications.findByIdAndCandidateId(applicationId, candidateId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Application not found"));
        if (FINAL_STATUSES.contains(application.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This application has already reached a final decision");
        }
        ApplicationStatus previous = application.getStatus();
        application.setStatus(ApplicationStatus.WITHDRAWN);
        history.append(application.getId(), previous, ApplicationStatus.WITHDRAWN);
        notifications.applicationStatusChanged(application);
        return ApplicationResponse.from(application);
    }

    private Account activeAccount(UUID id) {
        return accounts.findById(id).filter(Account::isActive)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account is inactive or missing"));
    }

    private static void requireRole(Account account, AccountRole role) {
        if (account.getRole() != role) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This action is not available for your account role");
    }

    private List<JobApplication> recruiterApplications(UUID recruiterId) {
        Map<UUID, JobApplication> results = new LinkedHashMap<>();
        applications.findByJobRecruiterIdOrderByAppliedAtDesc(recruiterId).forEach(item -> results.put(item.getId(), item));
        memberships.findByAccountId(recruiterId).stream()
            .filter(member -> member.getPermission() == CompanyPermission.OWNER || member.getPermission() == CompanyPermission.RECRUITER)
            .forEach(member -> applications.findByJobCompanyIdOrderByAppliedAtDesc(member.getCompanyId())
                .forEach(item -> results.put(item.getId(), item)));
        return results.values().stream().sorted(Comparator.comparing(JobApplication::getAppliedAt).reversed()).toList();
    }

    private boolean canManage(UUID recruiterId, JobPosting job) {
        if (job.getRecruiter().getId().equals(recruiterId)) return true;
        return memberships.findByCompanyIdAndAccountId(job.getCompany().getId(), recruiterId)
            .map(member -> member.getPermission() == CompanyPermission.OWNER || member.getPermission() == CompanyPermission.RECRUITER)
            .orElse(false);
    }

    private static Map<UUID, String> validateScreeningAnswers(List<JobScreeningQuestion> questions,
                                                               List<ApplicationDtos.ScreeningAnswerRequest> answers) {
        Map<UUID, String> supplied = new LinkedHashMap<>();
        if (answers != null) {
            for (ApplicationDtos.ScreeningAnswerRequest answer : answers) {
                if (answer.answerText() == null || answer.answerText().isBlank()) continue;
                if (supplied.putIfAbsent(answer.questionId(), answer.answerText().trim()) != null) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A screening question can only be answered once");
                }
            }
        }
        Map<UUID, JobScreeningQuestion> available = new LinkedHashMap<>();
        questions.forEach(question -> available.put(question.getId(), question));
        for (UUID questionId : supplied.keySet()) {
            if (!available.containsKey(questionId)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A screening answer does not belong to this job");
            }
        }
        for (JobScreeningQuestion question : questions) {
            String answer = supplied.get(question.getId());
            if (answer == null) {
                if (question.isRequired()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "All required screening questions must be answered");
                continue;
            }
            if (question.getAnswerType() == ScreeningQuestionType.YES_NO && !Set.of("yes", "no").contains(answer.toLowerCase(java.util.Locale.ROOT))) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A yes/no screening answer must be yes or no");
            }
            if (question.getAnswerType() == ScreeningQuestionType.SINGLE_CHOICE && !question.getOptions().contains(answer)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A screening answer must match one of the available options");
            }
        }
        return supplied;
    }
}
