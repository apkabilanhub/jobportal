package com.talentra.portal.applications;

import com.talentra.portal.accounts.Account;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "recruiter_application_notes")
public class RecruiterApplicationNote {
    @Id private UUID id;
    @ManyToOne(optional = false) @JoinColumn(name = "application_id", nullable = false) private JobApplication application;
    @ManyToOne(optional = false) @JoinColumn(name = "recruiter_id", nullable = false) private Account recruiter;
    @Column(name = "note_text", nullable = false, columnDefinition = "text") private String noteText;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt;

    protected RecruiterApplicationNote() {}
    RecruiterApplicationNote(JobApplication application, Account recruiter, String noteText) {
        this.application = application;
        this.recruiter = recruiter;
        this.noteText = noteText.trim();
    }
    @PrePersist void beforeInsert() {
        if (id == null) id = UUID.randomUUID();
        if (createdAt == null) createdAt = Instant.now();
        updatedAt = Instant.now();
    }
    @PreUpdate void beforeUpdate() { updatedAt = Instant.now(); }
    public UUID getId() { return id; }
    public UUID getApplicationId() { return application.getId(); }
    public UUID getRecruiterId() { return recruiter.getId(); }
    public String getNoteText() { return noteText; }
    public Instant getCreatedAt() { return createdAt; }
}
