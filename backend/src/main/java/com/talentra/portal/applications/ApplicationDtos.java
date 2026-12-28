package com.talentra.portal.applications;

import com.talentra.portal.accounts.AuthDtos.UserSummary;
import com.talentra.portal.jobs.JobDtos.JobResponse;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import jakarta.validation.Valid;
import java.time.Instant;
import java.util.UUID;
import java.util.List;

public final class ApplicationDtos {
    private ApplicationDtos() {}
    public record ApplyRequest(@Size(max = 12000) String coverLetter,
                               @Size(max = 20) List<@Valid ScreeningAnswerRequest> answers, UUID resumeId) {}
    public record ScreeningAnswerRequest(@NotNull UUID questionId, @Size(max = 12000) String answerText) {}
    public record ScreeningAnswerResponse(UUID id, UUID questionId, String question, String answerText) {
        static ScreeningAnswerResponse from(ApplicationScreeningAnswer answer) {
            return new ScreeningAnswerResponse(answer.getId(), answer.getQuestionId(), answer.getQuestionSnapshot(), answer.getAnswerText());
        }
    }
    public record StatusRequest(@NotNull ApplicationStatus status, @Size(max = 4000) String note) {}
    public record ApplicationResponse(UUID id, JobResponse job, UserSummary candidate, String coverLetter,
                                      ApplicationStatus status, String decisionNote, Instant appliedAt,
                                      List<ScreeningAnswerResponse> answers, UUID resumeId) {
        public static ApplicationResponse from(JobApplication application) {
            return new ApplicationResponse(application.getId(), JobResponse.from(application.getJob()),
                UserSummary.from(application.getCandidate()), application.getCoverLetter(), application.getStatus(),
                application.getDecisionNote(), application.getAppliedAt(),
                application.getScreeningAnswers().stream().map(ScreeningAnswerResponse::from).toList(),
                application.getResume() == null ? null : application.getResume().getId());
        }
    }
}
