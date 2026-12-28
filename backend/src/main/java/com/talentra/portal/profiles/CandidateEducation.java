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
@Table(name = "candidate_educations")
public class CandidateEducation {
    @Id @GeneratedValue(strategy = GenerationType.UUID) private UUID id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "account_id", nullable = false)
    private CandidateProfile profile;
    @Column(nullable = false, length = 200) private String institution;
    @Column(nullable = false, length = 180) private String degree;
    @Column(name = "field_of_study", length = 180) private String fieldOfStudy;
    @Column(length = 120) private String city;
    @Column(length = 100) private String country;
    @Column(name = "start_date") private LocalDate startDate;
    @Column(name = "end_date") private LocalDate endDate;
    @Column(name = "current_study", nullable = false) private boolean currentStudy;
    @Column(columnDefinition = "text") private String description;
    @Column(name = "created_at", nullable = false) private Instant createdAt;

    protected CandidateEducation() {}
    public CandidateEducation(String institution, String degree, String fieldOfStudy, String city, String country,
                              LocalDate startDate, LocalDate endDate, boolean currentStudy, String description) {
        this.institution = institution.trim();
        this.degree = degree.trim();
        this.fieldOfStudy = clean(fieldOfStudy);
        this.city = clean(city);
        this.country = clean(country);
        this.startDate = startDate;
        this.endDate = endDate;
        this.currentStudy = currentStudy;
        this.description = clean(description);
    }
    void attachTo(CandidateProfile owner) { this.profile = owner; }
    @PrePersist void beforeInsert() { if (createdAt == null) createdAt = Instant.now(); }
    private static String clean(String value) { return value == null || value.isBlank() ? null : value.trim(); }
    public UUID getId() { return id; }
    public String getInstitution() { return institution; }
    public String getDegree() { return degree; }
    public String getFieldOfStudy() { return fieldOfStudy; }
    public String getCity() { return city; }
    public String getCountry() { return country; }
    public LocalDate getStartDate() { return startDate; }
    public LocalDate getEndDate() { return endDate; }
    public boolean isCurrentStudy() { return currentStudy; }
    public String getDescription() { return description; }
}
