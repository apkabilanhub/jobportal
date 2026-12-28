package com.talentra.portal.companies;

import com.talentra.portal.accounts.Account;
import jakarta.persistence.Column;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.OrderBy;
import java.util.LinkedHashSet;
import java.util.Set;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "companies")
public class Company {
    @Id private UUID id;
    @Column(nullable = false, length = 180) private String name;
    @Column(nullable = false, unique = true, length = 200) private String slug;
    @Column(nullable = false, columnDefinition = "text") private String description;
    @Column(length = 500) private String website;
    @Column(length = 120) private String industry;
    @Column(name = "headquarters_country", length = 100) private String headquartersCountry;
    @Column(name = "employee_count_range", length = 40) private String employeeCountRange;
    @Column(name = "founded_year") private Short foundedYear;
    @Column(name = "culture_summary", columnDefinition = "text") private String cultureSummary;
    @ElementCollection
    @CollectionTable(name = "company_benefits", joinColumns = @JoinColumn(name = "company_id"))
    @Column(name = "benefit", nullable = false, length = 100)
    @OrderBy("benefit ASC")
    private Set<String> benefits = new LinkedHashSet<>();
    @Column(nullable = false) private boolean verified;
    @ManyToOne(optional = false) @JoinColumn(name = "created_by", nullable = false) private Account createdBy;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt;

    protected Company() {}

    public Company(String name, String slug, String description, String website, String industry,
                   String headquartersCountry, Account createdBy) {
        this.name = name.trim();
        this.slug = slug.trim().toLowerCase();
        this.description = description.trim();
        this.website = website;
        this.industry = industry;
        this.headquartersCountry = headquartersCountry;
        this.createdBy = createdBy;
    }

    @PrePersist void beforeInsert() {
        if (id == null) id = UUID.randomUUID();
        if (createdAt == null) createdAt = Instant.now();
        updatedAt = Instant.now();
    }
    @PreUpdate void beforeUpdate() { updatedAt = Instant.now(); }
    public UUID getId() { return id; }
    public String getName() { return name; }
    public String getSlug() { return slug; }
    public String getDescription() { return description; }
    public String getWebsite() { return website; }
    public String getIndustry() { return industry; }
    public String getHeadquartersCountry() { return headquartersCountry; }
    public String getEmployeeCountRange() { return employeeCountRange; }
    public Short getFoundedYear() { return foundedYear; }
    public String getCultureSummary() { return cultureSummary; }
    public Set<String> getBenefits() { return Set.copyOf(benefits); }
    public boolean isVerified() { return verified; }
    public Account getCreatedBy() { return createdBy; }
    public Instant getCreatedAt() { return createdAt; }
    public void setVerified(boolean verified) { this.verified = verified; }
    public void setDescription(String description) { this.description = description.trim(); }
    public void updateProfile(String description, String website, String industry, String headquartersCountry,
                              String employeeCountRange, Short foundedYear, String cultureSummary, Set<String> benefits) {
        this.description = description.trim();
        this.website = website;
        this.industry = industry;
        this.headquartersCountry = headquartersCountry;
        this.employeeCountRange = employeeCountRange;
        this.foundedYear = foundedYear;
        this.cultureSummary = cultureSummary;
        this.benefits.clear();
        if (benefits != null) benefits.stream().map(String::trim).filter(value -> !value.isBlank()).forEach(this.benefits::add);
    }
}
