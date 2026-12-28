package com.talentra.portal.profiles;

import com.talentra.portal.jobs.JobDtos.JobResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.UUID;

public final class ProfileDtos {
    private ProfileDtos() {}

    public record UpdateProfileRequest(
        @Size(max = 180) String headline,
        @Size(max = 12000) String summary,
        @Size(max = 120) String city,
        @Size(max = 100) String country,
        @PositiveOrZero Short experienceYears,
        boolean remotePreferred,
        @Pattern(regexp = "[A-Za-z]{3}") String desiredCurrency,
        @DecimalMin("0.00") BigDecimal desiredSalaryMin,
        @DecimalMin("0.00") BigDecimal desiredSalaryMax,
        @Size(max = 50) Set<@Size(min = 1, max = 100) String> skills,
        @Size(max = 500) @Pattern(regexp = "^$|https?://.+", message = "Portfolio URL must start with http:// or https://") String portfolioUrl,
        Boolean profilePublic
    ) {}

    public record EducationInput(
        @NotBlank @Size(max = 200) String institution,
        @NotBlank @Size(max = 180) String degree,
        @Size(max = 180) String fieldOfStudy,
        @Size(max = 120) String city,
        @Size(max = 100) String country,
        LocalDate startDate,
        LocalDate endDate,
        boolean currentStudy,
        @Size(max = 8000) String description
    ) {}

    public record ExperienceInput(
        @NotBlank @Size(max = 200) String employerName,
        @NotBlank @Size(max = 180) String jobTitle,
        @Size(max = 180) String location,
        @Size(max = 8000) String description,
        @NotNull LocalDate startDate,
        LocalDate endDate,
        boolean currentRole
    ) {}

    public record CertificationInput(
        @NotBlank @Size(max = 180) String name,
        @NotBlank @Size(max = 180) String issuer,
        @Size(max = 180) String credentialId,
        @Size(max = 500) @Pattern(regexp = "^$|https?://.+", message = "Credential URL must start with http:// or https://") String credentialUrl,
        LocalDate issuedAt,
        LocalDate expiresAt
    ) {}

    public record ProjectInput(
        @NotBlank @Size(max = 180) String name,
        @Size(max = 8000) String description,
        @Size(max = 500) @Pattern(regexp = "^$|https?://.+", message = "Project URL must start with http:// or https://") String projectUrl,
        LocalDate startDate,
        LocalDate endDate,
        @Size(max = 30) Set<@NotBlank @Size(max = 100) String> skills
    ) {}

    public record UpdateProfileDetailsRequest(
        @NotNull @Size(max = 30) List<@Valid EducationInput> educations,
        @NotNull @Size(max = 30) List<@Valid ExperienceInput> experiences,
        @NotNull @Size(max = 30) List<@Valid CertificationInput> certifications,
        @NotNull @Size(max = 30) List<@Valid ProjectInput> projects
    ) {}

    public record EducationResponse(UUID id, String institution, String degree, String fieldOfStudy,
                                    String city, String country, LocalDate startDate, LocalDate endDate,
                                    boolean currentStudy, String description) {
        static EducationResponse from(CandidateEducation value) {
            return new EducationResponse(value.getId(), value.getInstitution(), value.getDegree(), value.getFieldOfStudy(),
                value.getCity(), value.getCountry(), value.getStartDate(), value.getEndDate(), value.isCurrentStudy(), value.getDescription());
        }
    }

    public record ExperienceResponse(UUID id, String employerName, String jobTitle, String location, String description,
                                     LocalDate startDate, LocalDate endDate, boolean currentRole) {
        static ExperienceResponse from(CandidateExperience value) {
            return new ExperienceResponse(value.getId(), value.getEmployerName(), value.getJobTitle(), value.getLocation(),
                value.getDescription(), value.getStartDate(), value.getEndDate(), value.isCurrentRole());
        }
    }

    public record CertificationResponse(UUID id, String name, String issuer, String credentialId, String credentialUrl,
                                        LocalDate issuedAt, LocalDate expiresAt) {
        static CertificationResponse from(CandidateCertification value) {
            return new CertificationResponse(value.getId(), value.getName(), value.getIssuer(), value.getCredentialId(),
                value.getCredentialUrl(), value.getIssuedAt(), value.getExpiresAt());
        }
    }

    public record ProjectResponse(UUID id, String name, String description, String projectUrl,
                                  LocalDate startDate, LocalDate endDate, Set<String> skills) {
        static ProjectResponse from(CandidateProject value) {
            return new ProjectResponse(value.getId(), value.getName(), value.getDescription(), value.getProjectUrl(),
                value.getStartDate(), value.getEndDate(), value.getSkills());
        }
    }

    public record ProfileResponse(UUID accountId, String headline, String summary, String city, String country,
                                  Short experienceYears, boolean remotePreferred, String desiredCurrency,
                                  BigDecimal desiredSalaryMin, BigDecimal desiredSalaryMax, Set<String> skills,
                                  String portfolioUrl, boolean profilePublic, int completionPercent,
                                  List<EducationResponse> educations, List<ExperienceResponse> experiences,
                                  List<CertificationResponse> certifications, List<ProjectResponse> projects,
                                  Instant updatedAt) {
        static ProfileResponse from(CandidateProfile profile) {
            return new ProfileResponse(profile.getAccountId(), profile.getHeadline(), profile.getSummary(), profile.getCity(),
                profile.getCountry(), profile.getExperienceYears(), profile.isRemotePreferred(), profile.getDesiredCurrency(),
                profile.getDesiredSalaryMin(), profile.getDesiredSalaryMax(), profile.getSkills(), profile.getPortfolioUrl(),
                profile.isProfilePublic(), profile.completionPercent(),
                profile.getEducations().stream().map(EducationResponse::from).toList(),
                profile.getExperiences().stream().map(ExperienceResponse::from).toList(),
                profile.getCertifications().stream().map(CertificationResponse::from).toList(),
                profile.getProjects().stream().map(ProjectResponse::from).toList(), profile.getUpdatedAt());
        }
        static ProfileResponse empty(UUID accountId) {
            return new ProfileResponse(accountId, null, null, null, null, null, false, null, null, null, Set.of(), null,
                true, 0, List.of(), List.of(), List.of(), List.of(), null);
        }
    }

    public record PublicCandidateResponse(UUID accountId, String fullName, String headline, String summary,
                                          String city, String country, Short experienceYears, boolean remotePreferred,
                                          String desiredCurrency, BigDecimal desiredSalaryMin, BigDecimal desiredSalaryMax,
                                          Set<String> skills, String portfolioUrl, int completionPercent,
                                          List<EducationResponse> educations, List<ExperienceResponse> experiences,
                                          List<PublicCertificationResponse> certifications, List<ProjectResponse> projects) {
        static PublicCandidateResponse from(CandidateProfile profile) {
            return new PublicCandidateResponse(profile.getAccountId(), profile.getAccount().getFullName(), profile.getHeadline(),
                profile.getSummary(), profile.getCity(), profile.getCountry(), profile.getExperienceYears(), profile.isRemotePreferred(),
                profile.getDesiredCurrency(), profile.getDesiredSalaryMin(), profile.getDesiredSalaryMax(), profile.getSkills(),
                profile.getPortfolioUrl(), profile.completionPercent(), profile.getEducations().stream().map(EducationResponse::from).toList(),
                profile.getExperiences().stream().map(ExperienceResponse::from).toList(),
                profile.getCertifications().stream().map(PublicCertificationResponse::from).toList(),
                profile.getProjects().stream().map(ProjectResponse::from).toList());
        }
    }

    public record PublicCertificationResponse(UUID id, String name, String issuer, String credentialUrl,
                                              LocalDate issuedAt, LocalDate expiresAt) {
        static PublicCertificationResponse from(CandidateCertification value) {
            return new PublicCertificationResponse(value.getId(), value.getName(), value.getIssuer(), value.getCredentialUrl(),
                value.getIssuedAt(), value.getExpiresAt());
        }
    }

    public record RecommendedJob(JobResponse job, int score, Set<String> matchedSkills, Set<String> missingSkills,
                                 String explanation, java.util.Map<String, Integer> factors) {}
}
