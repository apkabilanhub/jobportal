package com.talentra.portal.companies;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import java.util.Set;
import java.time.Instant;
import java.util.UUID;

public final class CompanyDtos {
    private CompanyDtos() {}
    public record CreateCompanyRequest(
        @NotBlank @Size(max = 180) String name,
        @NotBlank @Size(max = 200) String slug,
        @NotBlank @Size(max = 8000) String description,
        @Size(max = 500) String website,
        @Size(max = 120) String industry,
        @Size(max = 100) String headquartersCountry
    ) {}
    public record UpdateCompanyProfileRequest(
        @NotBlank @Size(max = 8000) String description,
        @Size(max = 500) String website,
        @Size(max = 120) String industry,
        @Size(max = 100) String headquartersCountry,
        @Size(max = 40) String employeeCountRange,
        @Min(1700) @Max(2200) Short foundedYear,
        @Size(max = 12000) String cultureSummary,
        @Size(max = 30) Set<@NotBlank @Size(max = 100) String> benefits
    ) {}
    public record CompanyResponse(UUID id, String name, String slug, String description, String website,
                                  String industry, String headquartersCountry, String employeeCountRange,
                                  Short foundedYear, String cultureSummary, Set<String> benefits,
                                  boolean verified, Instant createdAt) {
        public static CompanyResponse from(Company company) {
            return new CompanyResponse(company.getId(), company.getName(), company.getSlug(), company.getDescription(),
                company.getWebsite(), company.getIndustry(), company.getHeadquartersCountry(), company.getEmployeeCountRange(),
                company.getFoundedYear(), company.getCultureSummary(), company.getBenefits(), company.isVerified(), company.getCreatedAt());
        }
    }
}
