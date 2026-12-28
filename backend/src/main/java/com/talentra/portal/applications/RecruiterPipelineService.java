package com.talentra.portal.applications;

import com.talentra.portal.accounts.Account;
import com.talentra.portal.accounts.AccountRepository;
import com.talentra.portal.accounts.AccountRole;
import com.talentra.portal.companies.CompanyMembershipRepository;
import com.talentra.portal.companies.CompanyPermission;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class RecruiterPipelineService {
    private final AccountRepository accounts;
    private final ApplicationRepository applications;
    private final CompanyMembershipRepository memberships;
    private final RecruiterApplicationNoteRepository notes;

    public RecruiterPipelineService(AccountRepository accounts, ApplicationRepository applications,
                                    CompanyMembershipRepository memberships, RecruiterApplicationNoteRepository notes) {
        this.accounts = accounts;
        this.applications = applications;
        this.memberships = memberships;
        this.notes = notes;
    }

    @Transactional(readOnly = true)
    public PipelineSummary pipeline(UUID recruiterId) {
        Account recruiter = activeRecruiter(recruiterId);
        Map<UUID, JobApplication> distinct = new LinkedHashMap<>();
        applications.findByJobRecruiterIdOrderByAppliedAtDesc(recruiter.getId())
            .forEach(application -> distinct.put(application.getId(), application));
        memberships.findByAccountId(recruiterId).stream()
            .filter(member -> member.getPermission() == CompanyPermission.OWNER || member.getPermission() == CompanyPermission.RECRUITER)
            .forEach(member -> applications.findByJobCompanyIdOrderByAppliedAtDesc(member.getCompanyId())
                .forEach(application -> distinct.put(application.getId(), application)));
        List<JobApplication> visible = distinct.values().stream()
            .sorted(Comparator.comparing(JobApplication::getAppliedAt).reversed()).toList();
        Map<ApplicationStatus, Long> totals = counts(visible);
        Map<UUID, List<JobApplication>> byJob = new LinkedHashMap<>();
        visible.forEach(application -> byJob.computeIfAbsent(application.getJob().getId(), unused -> new ArrayList<>()).add(application));
        List<JobPipeline> jobPipelines = byJob.entrySet().stream().map(entry -> {
            JobApplication sample = entry.getValue().get(0);
            return new JobPipeline(entry.getKey(), sample.getJob().getTitle(), sample.getJob().getCompany().getName(),
                entry.getValue().size(), counts(entry.getValue()));
        }).toList();
        return new PipelineSummary(visible.size(), totals, jobPipelines);
    }

    @Transactional(readOnly = true)
    public List<NoteResponse> listNotes(UUID recruiterId, UUID applicationId) {
        requireCanManage(recruiterId, applicationId);
        return notes.findByApplication_IdOrderByCreatedAtAsc(applicationId).stream().map(NoteResponse::from).toList();
    }

    @Transactional
    public NoteResponse addNote(UUID recruiterId, UUID applicationId, CreateNoteRequest request) {
        Account recruiter = requireCanManage(recruiterId, applicationId);
        JobApplication application = applications.findById(applicationId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Application not found"));
        return NoteResponse.from(notes.save(new RecruiterApplicationNote(application, recruiter, request.noteText())));
    }

    private Account requireCanManage(UUID recruiterId, UUID applicationId) {
        Account recruiter = activeRecruiter(recruiterId);
        JobApplication application = applications.findById(applicationId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Application not found"));
        boolean directRecruiter = application.getJob().getRecruiter().getId().equals(recruiterId);
        boolean companyRecruiter = memberships.findByCompanyIdAndAccountId(application.getJob().getCompany().getId(), recruiterId)
            .map(member -> member.getPermission() == CompanyPermission.OWNER || member.getPermission() == CompanyPermission.RECRUITER)
            .orElse(false);
        if (!directRecruiter && !companyRecruiter) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not manage this application");
        }
        return recruiter;
    }

    private Account activeRecruiter(UUID recruiterId) {
        Account recruiter = accounts.findById(recruiterId).filter(Account::isActive)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account is inactive or missing"));
        if (recruiter.getRole() != AccountRole.RECRUITER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Recruiter access is required");
        }
        return recruiter;
    }

    private static Map<ApplicationStatus, Long> counts(List<JobApplication> rows) {
        Map<ApplicationStatus, Long> result = new EnumMap<>(ApplicationStatus.class);
        for (ApplicationStatus status : ApplicationStatus.values()) {
            long count = rows.stream().filter(application -> application.getStatus() == status).count();
            if (count > 0) result.put(status, count);
        }
        return result;
    }

    public record PipelineSummary(long totalApplications, Map<ApplicationStatus, Long> byStatus, List<JobPipeline> jobs) {}
    public record JobPipeline(UUID jobId, String jobTitle, String companyName, long totalApplications,
                              Map<ApplicationStatus, Long> byStatus) {}
    public record CreateNoteRequest(@jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max = 8000) String noteText) {}
    public record NoteResponse(UUID id, UUID applicationId, UUID recruiterId, String noteText, java.time.Instant createdAt) {
        static NoteResponse from(RecruiterApplicationNote note) {
            return new NoteResponse(note.getId(), note.getApplicationId(), note.getRecruiterId(), note.getNoteText(), note.getCreatedAt());
        }
    }
}
