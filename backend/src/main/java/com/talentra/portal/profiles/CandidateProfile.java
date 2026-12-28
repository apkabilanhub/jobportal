package com.talentra.portal.profiles;

import com.talentra.portal.accounts.Account;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapsId;
import jakarta.persistence.OneToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Entity
@Table(name = "candidate_profiles")
public class CandidateProfile {
    @Id
    @Column(name = "account_id")
    private UUID accountId;

    @OneToOne(optional = false)
    @MapsId
    @JoinColumn(name = "account_id", nullable = false)
    private Account account;

    @Column(length = 180) private String headline;
    @Column(columnDefinition = "text") private String summary;
    @Column(length = 120) private String city;
    @Column(length = 100) private String country;
    @Column(name = "experience_years") private Short experienceYears;
    @Column(name = "remote_preferred", nullable = false) private boolean remotePreferred;
    @Column(name = "desired_currency", length = 3) private String desiredCurrency;
    @Column(name = "desired_salary_min", precision = 14, scale = 2) private BigDecimal desiredSalaryMin;
    @Column(name = "desired_salary_max", precision = 14, scale = 2) private BigDecimal desiredSalaryMax;
    @Column(name = "portfolio_url", length = 500) private String portfolioUrl;
    @Column(name = "profile_public", nullable = false) private boolean profilePublic = true;
    @ElementCollection
    @CollectionTable(name = "candidate_profile_skills", joinColumns = @JoinColumn(name = "account_id"))
    @Column(name = "skill", nullable = false, length = 100)
    private Set<String> skills = new HashSet<>();
    @OneToMany(mappedBy = "profile", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("startDate DESC")
    private List<CandidateEducation> educations = new ArrayList<>();
    @OneToMany(mappedBy = "profile", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("startDate DESC")
    private List<CandidateExperience> experiences = new ArrayList<>();
    @OneToMany(mappedBy = "profile", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("issuedAt DESC")
    private List<CandidateCertification> certifications = new ArrayList<>();
    @OneToMany(mappedBy = "profile", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("startDate DESC")
    private List<CandidateProject> projects = new ArrayList<>();
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt;

    protected CandidateProfile() {}
    public CandidateProfile(Account account) {
        this.account = account;
    }
    public void update(String headline, String summary, String city, String country, Short experienceYears,
                       boolean remotePreferred, String desiredCurrency, BigDecimal desiredSalaryMin,
                       BigDecimal desiredSalaryMax, Set<String> skills) {
        this.headline = headline;
        this.summary = summary;
        this.city = city;
        this.country = country;
        this.experienceYears = experienceYears;
        this.remotePreferred = remotePreferred;
        this.desiredCurrency = desiredCurrency;
        this.desiredSalaryMin = desiredSalaryMin;
        this.desiredSalaryMax = desiredSalaryMax;
        this.skills.clear();
        if (skills != null) this.skills.addAll(skills);
    }
    public void updatePortfolio(String portfolioUrl, Boolean profilePublic) {
        if (portfolioUrl != null) this.portfolioUrl = portfolioUrl.isBlank() ? null : portfolioUrl.trim();
        if (profilePublic != null) this.profilePublic = profilePublic;
    }
    public void replaceEducation(List<CandidateEducation> records) {
        educations.clear();
        records.forEach(record -> { record.attachTo(this); educations.add(record); });
    }
    public void replaceExperience(List<CandidateExperience> records) {
        experiences.clear();
        records.forEach(record -> { record.attachTo(this); experiences.add(record); });
    }
    public void replaceCertifications(List<CandidateCertification> records) {
        certifications.clear();
        records.forEach(record -> { record.attachTo(this); certifications.add(record); });
    }
    public void replaceProjects(List<CandidateProject> records) {
        projects.clear();
        records.forEach(record -> { record.attachTo(this); projects.add(record); });
    }
    @PrePersist void beforeInsert() {
        if (createdAt == null) createdAt = Instant.now();
        updatedAt = Instant.now();
    }
    @PreUpdate void beforeUpdate() { updatedAt = Instant.now(); }
    public UUID getAccountId() { return accountId; }
    public Account getAccount() { return account; }
    public String getHeadline() { return headline; }
    public String getSummary() { return summary; }
    public String getCity() { return city; }
    public String getCountry() { return country; }
    public Short getExperienceYears() { return experienceYears; }
    public boolean isRemotePreferred() { return remotePreferred; }
    public String getDesiredCurrency() { return desiredCurrency; }
    public BigDecimal getDesiredSalaryMin() { return desiredSalaryMin; }
    public BigDecimal getDesiredSalaryMax() { return desiredSalaryMax; }
    public String getPortfolioUrl() { return portfolioUrl; }
    public boolean isProfilePublic() { return profilePublic; }
    public Set<String> getSkills() { return Set.copyOf(skills); }
    public List<CandidateEducation> getEducations() { return List.copyOf(educations); }
    public List<CandidateExperience> getExperiences() { return List.copyOf(experiences); }
    public List<CandidateCertification> getCertifications() { return List.copyOf(certifications); }
    public List<CandidateProject> getProjects() { return List.copyOf(projects); }
    public Instant getUpdatedAt() { return updatedAt; }
    public int completionPercent() {
        int score = 0;
        if (headline != null && !headline.isBlank()) score += 10;
        if (summary != null && !summary.isBlank()) score += 10;
        if (city != null && !city.isBlank()) score += 5;
        if (country != null && !country.isBlank()) score += 5;
        if (experienceYears != null) score += 10;
        if (desiredCurrency != null && (desiredSalaryMin != null || desiredSalaryMax != null)) score += 5;
        if (!skills.isEmpty()) score += 15;
        if (!educations.isEmpty()) score += 10;
        if (!experiences.isEmpty()) score += 15;
        if (!certifications.isEmpty()) score += 5;
        if (!projects.isEmpty()) score += 5;
        if (portfolioUrl != null && !portfolioUrl.isBlank()) score += 5;
        return score;
    }
}
