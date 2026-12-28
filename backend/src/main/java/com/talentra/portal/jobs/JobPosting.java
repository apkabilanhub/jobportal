package com.talentra.portal.jobs;

import com.talentra.portal.accounts.Account;
import com.talentra.portal.companies.Company;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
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
import java.math.BigDecimal;
import java.time.Instant;
import java.util.HashSet;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Entity
@Table(name = "job_postings")
public class JobPosting {
    @Id private UUID id;
    @ManyToOne(optional = false) @JoinColumn(name = "company_id", nullable = false) private Company company;
    @ManyToOne(optional = false) @JoinColumn(name = "recruiter_id", nullable = false) private Account recruiter;
    @Column(nullable = false, length = 180) private String title;
    @Column(nullable = false, columnDefinition = "text") private String description;
    @Column(columnDefinition = "text") private String responsibilities;
    @Column(length = 120) private String city;
    @Column(length = 120) private String region;
    @Column(nullable = false, length = 100) private String country;
    @Column(nullable = false, length = 3) private String currency;
    @Column(name = "salary_min", precision = 14, scale = 2) private BigDecimal salaryMin;
    @Column(name = "salary_max", precision = 14, scale = 2) private BigDecimal salaryMax;
    @Column(name = "experience_min_years") private Short experienceMinYears;
    @Column(name = "experience_max_years") private Short experienceMaxYears;
    @Enumerated(EnumType.STRING) @Column(name = "employment_type", nullable = false, length = 24) private EmploymentType employmentType;
    @Enumerated(EnumType.STRING) @Column(name = "work_mode", nullable = false, length = 16) private WorkMode workMode;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 16) private JobStatus status;
    @Column(name = "duplicate_key", nullable = false, length = 32) private String duplicateKey;
    @Column(name = "moderation_note", columnDefinition = "text") private String moderationNote;
    @Column(name = "expires_at") private Instant expiresAt;
    @Column(name = "source_name", length = 80) private String sourceName;
    @Column(name = "external_id", length = 150) private String externalId;
    @Column(name = "source_url", length = 2048) private String sourceUrl;
    @Column(name = "apply_url", length = 2048) private String applyUrl;
    @Column(name = "source_location", length = 200) private String sourceLocation;
    @ElementCollection
    @CollectionTable(name = "job_skills", joinColumns = @JoinColumn(name = "job_id"))
    @Column(name = "skill", nullable = false, length = 100)
    private Set<String> requiredSkills = new HashSet<>();
    @OneToMany(mappedBy = "job", cascade = jakarta.persistence.CascadeType.ALL, orphanRemoval = true)
    @jakarta.persistence.OrderBy("displayOrder ASC")
    private List<JobScreeningQuestion> screeningQuestions = new ArrayList<>();
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt;

    protected JobPosting() {}

    public JobPosting(Company company, Account recruiter, String title, String description, String responsibilities,
                      String city, String region, String country, String currency, BigDecimal salaryMin,
                      BigDecimal salaryMax, Short experienceMinYears, Short experienceMaxYears,
                      EmploymentType employmentType, WorkMode workMode, Instant expiresAt, Set<String> requiredSkills) {
        this.company = company;
        this.recruiter = recruiter;
        this.title = title.trim();
        this.description = description.trim();
        this.responsibilities = responsibilities;
        this.city = city;
        this.region = region;
        this.country = country.trim();
        this.currency = currency.trim().toUpperCase();
        this.salaryMin = salaryMin;
        this.salaryMax = salaryMax;
        this.experienceMinYears = experienceMinYears;
        this.experienceMaxYears = experienceMaxYears;
        this.employmentType = employmentType;
        this.workMode = workMode;
        this.expiresAt = expiresAt;
        if (requiredSkills != null) this.requiredSkills = new HashSet<>(requiredSkills);
        this.status = JobStatus.OPEN;
    }

    @PrePersist void beforeInsert() {
        if (id == null) id = UUID.randomUUID();
        if (createdAt == null) createdAt = Instant.now();
        updatedAt = Instant.now();
    }
    @PreUpdate void beforeUpdate() { updatedAt = Instant.now(); }
    public UUID getId() { return id; }
    public Company getCompany() { return company; }
    public Account getRecruiter() { return recruiter; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public String getResponsibilities() { return responsibilities; }
    public String getCity() { return city; }
    public String getRegion() { return region; }
    public String getCountry() { return country; }
    public String getCurrency() { return currency; }
    public BigDecimal getSalaryMin() { return salaryMin; }
    public BigDecimal getSalaryMax() { return salaryMax; }
    public Short getExperienceMinYears() { return experienceMinYears; }
    public Short getExperienceMaxYears() { return experienceMaxYears; }
    public EmploymentType getEmploymentType() { return employmentType; }
    public WorkMode getWorkMode() { return workMode; }
    public JobStatus getStatus() { return status; }
    public Instant getExpiresAt() { return expiresAt; }
    public String getSourceName() { return sourceName; }
    public String getExternalId() { return externalId; }
    public String getSourceUrl() { return sourceUrl; }
    public String getApplyUrl() { return applyUrl; }
    public String getSourceLocation() { return sourceLocation; }
    public Set<String> getRequiredSkills() { return Set.copyOf(requiredSkills); }
    public List<JobScreeningQuestion> getScreeningQuestions() {
        return screeningQuestions.stream().sorted(Comparator.comparingInt(JobScreeningQuestion::getDisplayOrder)).toList();
    }
    public void replaceScreeningQuestions(List<JobDtos.ScreeningQuestionRequest> questions) {
        screeningQuestions.clear();
        if (questions == null) return;
        for (int index = 0; index < questions.size(); index++) {
            JobDtos.ScreeningQuestionRequest question = questions.get(index);
            screeningQuestions.add(new JobScreeningQuestion(this, question.prompt(), question.answerType(),
                question.required(), index, question.options()));
        }
    }
    public Instant getCreatedAt() { return createdAt; }
    public void setStatus(JobStatus status) { this.status = status; }
    public String getModerationNote() { return moderationNote; }
    public String getDuplicateKey() { return duplicateKey; }
    public void setDuplicateKey(String duplicateKey) { this.duplicateKey = duplicateKey; }
    public void setModerationNote(String moderationNote) { this.moderationNote = moderationNote; }
    public void update(String title, String description, String responsibilities, String city, String region,
                       String country, String currency, BigDecimal salaryMin, BigDecimal salaryMax,
                       Short experienceMinYears, Short experienceMaxYears, EmploymentType employmentType,
                       WorkMode workMode, Instant expiresAt, Set<String> requiredSkills) {
        this.title = title.trim();
        this.description = description.trim();
        this.responsibilities = responsibilities;
        this.city = city;
        this.region = region;
        this.country = country.trim();
        this.currency = currency.trim().toUpperCase();
        this.salaryMin = salaryMin;
        this.salaryMax = salaryMax;
        this.experienceMinYears = experienceMinYears;
        this.experienceMaxYears = experienceMaxYears;
        this.employmentType = employmentType;
        this.workMode = workMode;
        this.expiresAt = expiresAt;
        this.requiredSkills.clear();
        if (requiredSkills != null) this.requiredSkills.addAll(requiredSkills);
    }
}
