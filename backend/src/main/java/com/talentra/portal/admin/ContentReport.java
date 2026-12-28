package com.talentra.portal.admin;

import com.talentra.portal.accounts.Account;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "content_reports")
public class ContentReport {
    @Id private UUID id;
    @ManyToOne(optional = false) @JoinColumn(name = "reporter_id", nullable = false) private Account reporter;
    @Enumerated(EnumType.STRING) @Column(name = "subject_type", nullable = false, length = 16) private ReportSubjectType subjectType;
    @Column(name = "subject_id", nullable = false) private UUID subjectId;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 40) private ReportCategory category;
    @Column(nullable = false, columnDefinition = "text") private String details;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 16) private ContentReportStatus status = ContentReportStatus.PENDING;
    @ManyToOne @JoinColumn(name = "reviewed_by") private Account reviewedBy;
    @Column(name = "review_note", columnDefinition = "text") private String reviewNote;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @Column(name = "reviewed_at") private Instant reviewedAt;
    protected ContentReport() {}
    public ContentReport(Account reporter, ReportSubjectType subjectType, UUID subjectId, ReportCategory category, String details) {
        this.reporter = reporter; this.subjectType = subjectType; this.subjectId = subjectId; this.category = category; this.details = details.trim();
    }
    @PrePersist void beforeInsert() { if (id == null) id = UUID.randomUUID(); if (createdAt == null) createdAt = Instant.now(); }
    public void review(Account reviewer, ContentReportStatus status, String note) {
        this.reviewedBy = reviewer; this.status = status; this.reviewNote = note; this.reviewedAt = Instant.now();
    }
    public UUID getId() { return id; }
    public Account getReporter() { return reporter; }
    public ReportSubjectType getSubjectType() { return subjectType; }
    public UUID getSubjectId() { return subjectId; }
    public ReportCategory getCategory() { return category; }
    public String getDetails() { return details; }
    public ContentReportStatus getStatus() { return status; }
    public Account getReviewedBy() { return reviewedBy; }
    public String getReviewNote() { return reviewNote; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getReviewedAt() { return reviewedAt; }
}
