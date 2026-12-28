package com.talentra.portal.profiles;

import com.talentra.portal.accounts.Account;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "saved_searches")
public class SavedSearch {
    @Id private UUID id;
    @ManyToOne(optional = false) @JoinColumn(name = "account_id", nullable = false) private Account account;
    @Column(nullable = false, length = 120) private String name;
    @Column(name = "query_text", length = 180) private String queryText;
    @Column(length = 100) private String country;
    @Column(length = 120) private String city;
    @Column(name = "employment_type", length = 24) private String employmentType;
    @Column(name = "work_mode", length = 16) private String workMode;
    @Column(name = "salary_min", precision = 14, scale = 2) private BigDecimal salaryMin;
    @Column(name = "salary_max", precision = 14, scale = 2) private BigDecimal salaryMax;
    @Column(length = 3) private String currency;
    @Column(name = "notify_email", nullable = false) private boolean notifyEmail;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    protected SavedSearch() {}
    public SavedSearch(Account account, String name, String queryText, String country, String city, String employmentType,
                       String workMode, BigDecimal salaryMin, BigDecimal salaryMax, String currency, boolean notifyEmail) {
        this.account = account; this.name = name.trim(); this.queryText = queryText; this.country = country; this.city = city;
        this.employmentType = employmentType; this.workMode = workMode; this.salaryMin = salaryMin; this.salaryMax = salaryMax;
        this.currency = currency; this.notifyEmail = notifyEmail;
    }
    @PrePersist void beforeInsert() { if (id == null) id = UUID.randomUUID(); if (createdAt == null) createdAt = Instant.now(); }
    public UUID getId() { return id; }
    public Account getAccount() { return account; }
    public String getName() { return name; }
    public String getQueryText() { return queryText; }
    public String getCountry() { return country; }
    public String getCity() { return city; }
    public String getEmploymentType() { return employmentType; }
    public String getWorkMode() { return workMode; }
    public BigDecimal getSalaryMin() { return salaryMin; }
    public BigDecimal getSalaryMax() { return salaryMax; }
    public String getCurrency() { return currency; }
    public boolean isNotifyEmail() { return notifyEmail; }
    public Instant getCreatedAt() { return createdAt; }
}
