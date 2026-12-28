package com.talentra.portal.profiles;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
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
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

@Entity
@Table(name = "candidate_projects")
public class CandidateProject {
    @Id @GeneratedValue(strategy = GenerationType.UUID) private UUID id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "account_id", nullable = false)
    private CandidateProfile profile;
    @Column(nullable = false, length = 180) private String name;
    @Column(columnDefinition = "text") private String description;
    @Column(name = "project_url", length = 500) private String projectUrl;
    @Column(name = "start_date") private LocalDate startDate;
    @Column(name = "end_date") private LocalDate endDate;
    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(name = "candidate_project_skills", joinColumns = @JoinColumn(name = "project_id"))
    @Column(name = "skill", nullable = false, length = 100)
    private Set<String> skills = new HashSet<>();
    @Column(name = "created_at", nullable = false) private Instant createdAt;

    protected CandidateProject() {}
    public CandidateProject(String name, String description, String projectUrl, LocalDate startDate,
                            LocalDate endDate, Set<String> skills) {
        this.name = name.trim();
        this.description = clean(description);
        this.projectUrl = clean(projectUrl);
        this.startDate = startDate;
        this.endDate = endDate;
        if (skills != null) this.skills.addAll(skills);
    }
    void attachTo(CandidateProfile owner) { this.profile = owner; }
    @PrePersist void beforeInsert() { if (createdAt == null) createdAt = Instant.now(); }
    private static String clean(String value) { return value == null || value.isBlank() ? null : value.trim(); }
    public UUID getId() { return id; }
    public String getName() { return name; }
    public String getDescription() { return description; }
    public String getProjectUrl() { return projectUrl; }
    public LocalDate getStartDate() { return startDate; }
    public LocalDate getEndDate() { return endDate; }
    public Set<String> getSkills() { return Set.copyOf(skills); }
}
