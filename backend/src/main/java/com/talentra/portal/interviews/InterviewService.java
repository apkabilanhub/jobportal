package com.talentra.portal.interviews;

import com.talentra.portal.accounts.Account;
import com.talentra.portal.accounts.AccountRepository;
import com.talentra.portal.accounts.AccountRole;
import com.talentra.portal.companies.CompanyMembershipRepository;
import com.talentra.portal.companies.CompanyPermission;
import com.talentra.portal.applications.ApplicationRepository;
import com.talentra.portal.applications.ApplicationStatus;
import com.talentra.portal.applications.JobApplication;
import com.talentra.portal.notifications.NotificationService;
import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class InterviewService {
    private final InterviewRepository interviews;
    private final ApplicationRepository applications;
    private final AccountRepository accounts;
    private final CompanyMembershipRepository memberships;
    private final NotificationService notifications;
    public InterviewService(InterviewRepository interviews, ApplicationRepository applications, AccountRepository accounts,
                            CompanyMembershipRepository memberships, NotificationService notifications) {
        this.interviews = interviews; this.applications = applications; this.accounts = accounts;
        this.memberships = memberships; this.notifications = notifications;
    }

    @Transactional(readOnly = true)
    public List<InterviewResponse> list(UUID accountId) {
        Account account = active(accountId);
        List<ScheduledInterview> records = account.getRole() == AccountRole.CANDIDATE
            ? interviews.findByApplicationCandidateIdOrderByStartsAtAsc(accountId)
            : interviews.findByOrganizerIdOrderByStartsAtAsc(accountId);
        return records.stream().map(InterviewResponse::from).toList();
    }

    @Transactional
    public InterviewResponse schedule(UUID recruiterId, UUID applicationId, ScheduleRequest request) {
        Account organizer = active(recruiterId);
        requireRecruiter(organizer);
        JobApplication application = applications.findById(applicationId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Application not found"));
        if (!canManage(organizer, application.getJob())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not manage this application");
        }
        if (application.getStatus() == ApplicationStatus.WITHDRAWN || application.getStatus() == ApplicationStatus.REJECTED
            || application.getStatus() == ApplicationStatus.OFFERED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This application cannot be scheduled for an interview");
        }
        ZoneId zone;
        try { zone = ZoneId.of(request.timezone()); }
        catch (Exception exception) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Timezone must be a valid IANA timezone"); }
        if (request.startsAt().isBefore(Instant.now().plusSeconds(300))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Interview must start at least five minutes from now");
        }
        validateMeetingUrl(request.meetingUrl());
        ScheduledInterview interview = interviews.save(new ScheduledInterview(application, organizer, request.startsAt(),
            request.durationMinutes(), zone.getId(), request.meetingUrl(), request.notes()));
        application.setStatus(ApplicationStatus.INTERVIEW);
        notifications.interviewScheduled(application, application.getJob().getTitle() + " interview at "
            + interview.getStartsAt().atZone(zone).format(DateTimeFormatter.ofPattern("EEE, d MMM yyyy HH:mm z")));
        return InterviewResponse.from(interview);
    }

    @Transactional
    public InterviewResponse respond(UUID candidateId, UUID interviewId, CandidateResponse response) {
        Account candidate = active(candidateId);
        if (candidate.getRole() != AccountRole.CANDIDATE) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Candidate access is required");
        ScheduledInterview interview = interviews.findByIdAndApplicationCandidateId(interviewId, candidateId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Interview not found"));
        if (interview.getStatus() != InterviewStatus.SCHEDULED) throw new ResponseStatusException(HttpStatus.CONFLICT, "Interview is not scheduled");
        if (response == CandidateResponse.PENDING) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose accepted or declined");
        interview.respond(response);
        return InterviewResponse.from(interview);
    }

    @Transactional
    public InterviewResponse cancel(UUID recruiterId, UUID interviewId) {
        Account recruiter = active(recruiterId);
        requireRecruiter(recruiter);
        ScheduledInterview interview = interviews.findById(interviewId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Interview not found"));
        if (!canManage(recruiter, interview.getApplication().getJob())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not manage this interview");
        }
        interview.cancel();
        notifications.interviewScheduled(interview.getApplication(), "The interview for " + interview.getApplication().getJob().getTitle() + " was cancelled.");
        return InterviewResponse.from(interview);
    }

    @Transactional(readOnly = true)
    public CalendarInvite calendar(UUID accountId, UUID interviewId) {
        Account account = active(accountId);
        ScheduledInterview interview = interviews.findById(interviewId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Interview not found"));
        boolean candidate = interview.getApplication().getCandidate().getId().equals(accountId);
        boolean organizer = interview.getOrganizer().getId().equals(accountId);
        if (!candidate && !organizer && account.getRole() != AccountRole.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not have access to this interview");
        }
        return new CalendarInvite(interview.getApplication().getJob().getTitle() + " interview", ics(interview));
    }

    private static String ics(ScheduledInterview interview) {
        Instant start = interview.getStartsAt();
        Instant end = start.plusSeconds(interview.getDurationMinutes() * 60L);
        String summary = escape(interview.getApplication().getJob().getTitle() + " interview");
        String description = escape(interview.getNotes() == null ? "Interview for " + interview.getApplication().getJob().getTitle() : interview.getNotes());
        String location = escape(interview.getMeetingUrl() == null ? "" : interview.getMeetingUrl());
        return "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Talentra//Interview Calendar//EN\r\nMETHOD:REQUEST\r\nBEGIN:VEVENT\r\nUID:"
            + interview.getId() + "@talentra\r\nDTSTAMP:" + DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'").withZone(ZoneId.of("UTC")).format(Instant.now())
            + "\r\nDTSTART:" + DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'").withZone(ZoneId.of("UTC")).format(start)
            + "\r\nDTEND:" + DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'").withZone(ZoneId.of("UTC")).format(end)
            + "\r\nSUMMARY:" + summary + "\r\nDESCRIPTION:" + description + "\r\nLOCATION:" + location
            + "\r\nSTATUS:" + (interview.getStatus() == InterviewStatus.CANCELLED ? "CANCELLED" : "CONFIRMED")
            + "\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n";
    }
    private static String escape(String value) {
        return value.replace("\\", "\\\\").replace("\r\n", "\\n").replace("\r", "\\n").replace("\n", "\\n")
            .replace(",", "\\,").replace(";", "\\;");
    }
    private static void validateMeetingUrl(String value) {
        if (value == null || value.isBlank()) return;
        try {
            var url = java.net.URI.create(value);
            if (!"https".equalsIgnoreCase(url.getScheme()) || url.getHost() == null) throw new IllegalArgumentException();
        } catch (Exception exception) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Meeting link must be a valid HTTPS URL"); }
    }
    private Account active(UUID id) {
        return accounts.findById(id).filter(Account::isActive)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account is inactive or missing"));
    }
    private static void requireRecruiter(Account account) {
        if (account.getRole() != AccountRole.RECRUITER && account.getRole() != AccountRole.ADMIN)
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Recruiter access is required");
    }
    private boolean canManage(Account account, com.talentra.portal.jobs.JobPosting job) {
        if (account.getRole() == AccountRole.ADMIN || job.getRecruiter().getId().equals(account.getId())) return true;
        return memberships.findByCompanyIdAndAccountId(job.getCompany().getId(), account.getId())
            .map(membership -> membership.getPermission() == CompanyPermission.OWNER || membership.getPermission() == CompanyPermission.RECRUITER)
            .orElse(false);
    }

    public record ScheduleRequest(@NotNull @Future Instant startsAt, @Min(15) @Max(240) short durationMinutes,
                                  @NotBlank @Size(max = 80) String timezone,
                                  @Size(max = 1000) String meetingUrl, @Size(max = 8000) String notes) {}
    public record CandidateResponseRequest(@NotNull CandidateResponse response) {}
    public record InterviewResponse(UUID id, UUID applicationId, String jobTitle, String candidateName, Instant startsAt,
                                    short durationMinutes, String timezone, String meetingUrl, String notes,
                                    InterviewStatus status, CandidateResponse candidateResponse) {
        static InterviewResponse from(ScheduledInterview interview) {
            return new InterviewResponse(interview.getId(), interview.getApplication().getId(), interview.getApplication().getJob().getTitle(),
                interview.getApplication().getCandidate().getFullName(), interview.getStartsAt(), interview.getDurationMinutes(),
                interview.getTimezone(), interview.getMeetingUrl(), interview.getNotes(), interview.getStatus(), interview.getCandidateResponse());
        }
    }
    public record CalendarInvite(String filename, String content) {}
}
