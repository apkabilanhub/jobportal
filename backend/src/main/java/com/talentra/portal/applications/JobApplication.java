package com.talentra.portal.applications;

import com.talentra.portal.accounts.Account;
import com.talentra.portal.jobs.JobPosting;
import com.talentra.portal.resumes.ResumeDocument;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.Instant;
import java.util.UUID;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "candidate_applications", uniqueConstraints = @UniqueConstraint(name = "uq_candidate_job_application", columnNames = {"job_id", "candidate_id"}))
public class JobApplication {
    @Id private UUID id;
    @ManyToOne(optional = false) @JoinColumn(name = "job_id", nullable = false) private JobPosting job;
    @ManyToOne(optional = false) @JoinColumn(name = "candidate_id", nullable = false) private Account candidate;
    @Column(name = "cover_letter", columnDefinition = "text") private String coverLetter;
    @ManyToOne @JoinColumn(name = "resume_document_id") private ResumeDocument resume;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 24) private ApplicationStatus status;
    @Column(name = "decision_note", columnDefinition = "text") private String decisionNote;
    @Column(name = "applied_at", nullable = false) private Instant appliedAt;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt;
    @OneToMany(mappedBy = "application", cascade = jakarta.persistence.CascadeType.ALL, orphanRemoval = true)
    private List<ApplicationScreeningAnswer> screeningAnswers = new ArrayList<>();

    protected JobApplication() {}
    public JobApplication(JobPosting job, Account candidate, String coverLetter) {
        this.job = job;
        this.candidate = candidate;
        this.coverLetter = coverLetter;
        this.status = ApplicationStatus.SUBMITTED;
    }
    @PrePersist void beforeInsert() {
        if (id == null) id = UUID.randomUUID();
        if (appliedAt == null) appliedAt = Instant.now();
        updatedAt = Instant.now();
    }
    @PreUpdate void beforeUpdate() { updatedAt = Instant.now(); }
    public UUID getId() { return id; }
    public JobPosting getJob() { return job; }
    public Account getCandidate() { return candidate; }
    public String getCoverLetter() { return coverLetter; }
    public ResumeDocument getResume() { return resume; }
    public void setResume(ResumeDocument resume) { this.resume = resume; }
    public ApplicationStatus getStatus() { return status; }
    public String getDecisionNote() { return decisionNote; }
    public Instant getAppliedAt() { return appliedAt; }
    public List<ApplicationScreeningAnswer> getScreeningAnswers() { return List.copyOf(screeningAnswers); }
    void addScreeningAnswer(com.talentra.portal.jobs.JobScreeningQuestion question, String answerText) {
        screeningAnswers.add(new ApplicationScreeningAnswer(this, question, answerText));
    }
    public void setStatus(ApplicationStatus status) { this.status = status; }
    public void setDecisionNote(String decisionNote) { this.decisionNote = decisionNote; }
    public void eraseCandidateData() { this.coverLetter = null; }
}
