package com.talentra.portal.jobs;

import com.talentra.portal.companies.CompanyDtos.CompanyResponse;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import jakarta.validation.Valid;
import java.util.List;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Set;
import java.util.UUID;

public final class JobDtos {
    private JobDtos() {}
    public record JobRequest(
        @NotNull UUID companyId,
        @NotBlank @Size(max = 180) String title,
        @NotBlank @Size(max = 20000) String description,
        @Size(max = 20000) String responsibilities,
        @Size(max = 120) String city,
        @Size(max = 120) String region,
        @NotBlank @Size(max = 100) String country,
        @NotBlank @Pattern(regexp = "[A-Za-z]{3}") String currency,
        @DecimalMin("0.00") BigDecimal salaryMin,
        @DecimalMin("0.00") BigDecimal salaryMax,
        @PositiveOrZero Short experienceMinYears,
        @PositiveOrZero Short experienceMaxYears,
        @NotNull EmploymentType employmentType,
        @NotNull WorkMode workMode,
        Instant expiresAt,
        Set<@NotBlank @Size(max = 100) String> requiredSkills,
        @Size(max = 20) List<@Valid ScreeningQuestionRequest> screeningQuestions
    ) {}
    public record ScreeningQuestionRequest(
        @NotBlank @Size(max = 1000) String prompt,
        @NotNull ScreeningQuestionType answerType,
        boolean required,
        @Size(max = 20) List<@NotBlank @Size(max = 240) String> options
    ) {}
    public record ScreeningQuestionResponse(UUID id, String prompt, ScreeningQuestionType answerType,
                                            boolean required, int displayOrder, List<String> options) {
        static ScreeningQuestionResponse from(JobScreeningQuestion question) {
            return new ScreeningQuestionResponse(question.getId(), question.getPrompt(), question.getAnswerType(),
                question.isRequired(), question.getDisplayOrder(), question.getOptions());
        }
    }
    public record JobResponse(UUID id, CompanyResponse company, String title, String description, String responsibilities,
                              String city, String region, String country, String currency, BigDecimal salaryMin,
                              BigDecimal salaryMax, Short experienceMinYears, Short experienceMaxYears,
                              EmploymentType employmentType, WorkMode workMode, JobStatus status, Instant expiresAt,
                              Set<String> requiredSkills, List<ScreeningQuestionResponse> screeningQuestions,
                              Instant createdAt, String moderationNote, String sourceName, String externalId,
                              String sourceUrl, String applyUrl, String sourceLocation) {
        public static JobResponse from(JobPosting job) {
            return new JobResponse(job.getId(), CompanyResponse.from(job.getCompany()), job.getTitle(), job.getDescription(),
                job.getResponsibilities(), job.getCity(), job.getRegion(), job.getCountry(), job.getCurrency(),
                job.getSalaryMin(), job.getSalaryMax(), job.getExperienceMinYears(), job.getExperienceMaxYears(),
                job.getEmploymentType(), job.getWorkMode(), job.getStatus(), job.getExpiresAt(), job.getRequiredSkills(),
                job.getScreeningQuestions().stream().map(ScreeningQuestionResponse::from).toList(), job.getCreatedAt(), job.getModerationNote(),
                job.getSourceName(), job.getExternalId(), job.getSourceUrl(), job.getApplyUrl(), job.getSourceLocation());
        }
    }
}
