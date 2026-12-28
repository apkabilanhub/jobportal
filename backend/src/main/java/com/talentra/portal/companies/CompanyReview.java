package com.talentra.portal.companies;

import com.talentra.portal.accounts.Account;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "company_reviews")
public class CompanyReview {
    @Id private UUID id;
    @ManyToOne(optional = false) @JoinColumn(name = "company_id", nullable = false) private Company company;
    @ManyToOne(optional = false) @JoinColumn(name = "reviewer_id", nullable = false) private Account reviewer;
    @Column(nullable = false) private Short rating;
    @Column(name = "review_text", nullable = false, columnDefinition = "text") private String reviewText;
    @Enumerated(EnumType.STRING) @Column(name = "review_type", nullable = false, length = 16) private ReviewType reviewType;
    @Column(name = "job_title", length = 180) private String jobTitle;
    @Column(length = 100) private String country;
    @Column(name = "salary_currency", length = 3) private String salaryCurrency;
    @Column(name = "annual_salary", precision = 14, scale = 2) private BigDecimal annualSalary;
    @Column(name = "interview_process", columnDefinition = "text") private String interviewProcess;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 16) private ReviewStatus status = ReviewStatus.PENDING;
    @Column(name = "moderation_note", columnDefinition = "text") private String moderationNote;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt;
    protected CompanyReview() {}
    public CompanyReview(Company company, Account reviewer, Short rating, String reviewText, ReviewType reviewType,
                         String jobTitle, String country, String salaryCurrency, BigDecimal annualSalary,
                         String interviewProcess) {
        this.company = company;
        this.reviewer = reviewer;
        this.rating = rating;
        this.reviewText = reviewText.trim();
        this.reviewType = reviewType;
        this.jobTitle = jobTitle;
        this.country = country;
        this.salaryCurrency = salaryCurrency;
        this.annualSalary = annualSalary;
        this.interviewProcess = interviewProcess;
    }
    @PrePersist void beforeInsert() { if (id == null) id = UUID.randomUUID(); if (createdAt == null) createdAt = Instant.now(); updatedAt = Instant.now(); }
    @PreUpdate void beforeUpdate() { updatedAt = Instant.now(); }
    public UUID getId() { return id; }
    public Company getCompany() { return company; }
    public Account getReviewer() { return reviewer; }
    public Short getRating() { return rating; }
    public String getReviewText() { return reviewText; }
    public ReviewType getReviewType() { return reviewType; }
    public String getJobTitle() { return jobTitle; }
    public String getCountry() { return country; }
    public String getSalaryCurrency() { return salaryCurrency; }
    public BigDecimal getAnnualSalary() { return annualSalary; }
    public String getInterviewProcess() { return interviewProcess; }
    public ReviewStatus getStatus() { return status; }
    public String getModerationNote() { return moderationNote; }
    public Instant getCreatedAt() { return createdAt; }
    public void moderate(ReviewStatus status, String note) { this.status = status; this.moderationNote = note; }
}
