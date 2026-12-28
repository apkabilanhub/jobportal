package com.talentra.portal.companies;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface CompanyReviewRepository extends JpaRepository<CompanyReview, UUID> {
    boolean existsByCompanyIdAndReviewerIdAndReviewType(UUID companyId, UUID reviewerId, ReviewType type);
    List<CompanyReview> findByCompanyIdAndStatusOrderByCreatedAtDesc(UUID companyId, ReviewStatus status);
    List<CompanyReview> findByStatusOrderByCreatedAtAsc(ReviewStatus status);
    @Query("select r.country, r.jobTitle, r.salaryCurrency, avg(r.annualSalary), count(r) from CompanyReview r where r.company.id = :companyId and r.status = com.talentra.portal.companies.ReviewStatus.PUBLISHED and r.annualSalary is not null group by r.country, r.jobTitle, r.salaryCurrency order by count(r) desc")
    List<Object[]> salarySummary(UUID companyId);
    void deleteByReviewerId(UUID reviewerId);
}
