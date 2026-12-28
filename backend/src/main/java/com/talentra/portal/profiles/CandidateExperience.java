package com.talentra.portal.profiles;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "candidate_experiences")
public class CandidateExperience {
    @Id @GeneratedValue(strategy = GenerationType.UUID) private UUID id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "account_id", nullable = false)
    private CandidateProfile profile;
    @Column(name = "employer_name", nullable = false, length = 200) private String employerName;
    @Column(name = "job_title", nullable = false, length = 180) private String jobTitle;
    @Column(length = 180) private String location;
    @Column(columnDefinition = "text") private String description;
    @Column(name = "start_date", nullable = false) private LocalDate startDate;
    @Column(name = "end_date") private LocalDate endDate;
    @Column(name = "is_current_role", nullable = false) private boolean currentRole;
    @Column(name = "created_at", nullable = false) private Instant createdAt;

    protected CandidateExperience() {}
    public CandidateExperience(String employerName, String jobTitle, String location, String description,
                               LocalDate startDate, LocalDate endDate, boolean currentRole) {
        this.employerName = employerName.trim();
        this.jobTitle = jobTitle.trim();
        this.location = clean(location);
        this.description = clean(description);
        this.startDate = startDate;
        this.endDate = endDate;
        this.currentRole = currentRole;
    }
    void attachTo(CandidateProfile owner) { this.profile = owner; }
    @PrePersist void beforeInsert() { if (createdAt == null) createdAt = Instant.now(); }
    private static String clean(String value) { return value == null || value.isBlank() ? null : value.trim(); }
    public UUID getId() { return id; }
    public String getEmployerName() { return employerName; }
    public String getJobTitle() { return jobTitle; }
    public String getLocation() { return location; }
    public String getDescription() { return description; }
    public LocalDate getStartDate() { return startDate; }
    public LocalDate getEndDate() { return endDate; }
    public boolean isCurrentRole() { return currentRole; }
}
