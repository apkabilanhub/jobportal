package com.talentra.portal.jobs;

import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.springframework.data.jpa.domain.Specification;

public final class JobSpecifications {
    private JobSpecifications() {}

    public static Specification<JobPosting> discover(String queryText, String country, String city, String currency,
                                                      BigDecimal salaryMin, BigDecimal salaryMax,
                                                      EmploymentType employmentType, WorkMode workMode,
                                                      List<String> skills) {
        return (root, query, builder) -> {
            query.distinct(true);
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(builder.equal(root.get("status"), JobStatus.OPEN));
            predicates.add(builder.or(builder.isNull(root.get("expiresAt")), builder.greaterThan(root.get("expiresAt"), Instant.now())));

            if (queryText != null && !queryText.isBlank()) {
                String pattern = "%" + queryText.trim().toLowerCase(Locale.ROOT) + "%";
                Join<JobPosting, String> skillJoin = root.join("requiredSkills", JoinType.LEFT);
                Join<JobPosting, com.talentra.portal.companies.Company> company = root.join("company", JoinType.LEFT);
                predicates.add(builder.or(
                    builder.like(builder.lower(root.get("title")), pattern),
                    builder.like(builder.lower(root.get("description")), pattern),
                    builder.like(builder.lower(root.get("country")), pattern),
                    builder.like(builder.lower(builder.coalesce(root.get("city"), "")), pattern),
                    builder.like(builder.lower(company.get("name")), pattern),
                    builder.like(builder.lower(skillJoin), pattern)
                ));
            }
            if (country != null && !country.isBlank()) predicates.add(builder.equal(builder.lower(root.get("country")), country.trim().toLowerCase(Locale.ROOT)));
            if (city != null && !city.isBlank()) predicates.add(builder.like(builder.lower(root.get("city")), "%" + city.trim().toLowerCase(Locale.ROOT) + "%"));
            if (currency != null && !currency.isBlank()) predicates.add(builder.equal(builder.upper(root.get("currency")), currency.trim().toUpperCase(Locale.ROOT)));
            if (salaryMin != null) predicates.add(builder.or(builder.isNull(root.get("salaryMax")), builder.greaterThanOrEqualTo(root.get("salaryMax"), salaryMin)));
            if (salaryMax != null) predicates.add(builder.or(builder.isNull(root.get("salaryMin")), builder.lessThanOrEqualTo(root.get("salaryMin"), salaryMax)));
            if (employmentType != null) predicates.add(builder.equal(root.get("employmentType"), employmentType));
            if (workMode != null) predicates.add(builder.equal(root.get("workMode"), workMode));
            if (skills != null && !skills.isEmpty()) {
                Join<JobPosting, String> skillJoin = root.join("requiredSkills", JoinType.LEFT);
                predicates.add(builder.lower(skillJoin).in(skills.stream().map(value -> value.trim().toLowerCase(Locale.ROOT)).toList()));
            }
            return builder.and(predicates.toArray(Predicate[]::new));
        };
    }
}
