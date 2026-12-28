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
@Table(name = "candidate_certifications")
public class CandidateCertification {
    @Id @GeneratedValue(strategy = GenerationType.UUID) private UUID id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "account_id", nullable = false)
    private CandidateProfile profile;
    @Column(nullable = false, length = 180) private String name;
    @Column(nullable = false, length = 180) private String issuer;
    @Column(name = "credential_id", length = 180) private String credentialId;
    @Column(name = "credential_url", length = 500) private String credentialUrl;
    @Column(name = "issued_at") private LocalDate issuedAt;
    @Column(name = "expires_at") private LocalDate expiresAt;
    @Column(name = "created_at", nullable = false) private Instant createdAt;

    protected CandidateCertification() {}
    public CandidateCertification(String name, String issuer, String credentialId, String credentialUrl,
                                  LocalDate issuedAt, LocalDate expiresAt) {
        this.name = name.trim();
        this.issuer = issuer.trim();
        this.credentialId = clean(credentialId);
        this.credentialUrl = clean(credentialUrl);
        this.issuedAt = issuedAt;
        this.expiresAt = expiresAt;
    }
    void attachTo(CandidateProfile owner) { this.profile = owner; }
    @PrePersist void beforeInsert() { if (createdAt == null) createdAt = Instant.now(); }
    private static String clean(String value) { return value == null || value.isBlank() ? null : value.trim(); }
    public UUID getId() { return id; }
    public String getName() { return name; }
    public String getIssuer() { return issuer; }
    public String getCredentialId() { return credentialId; }
    public String getCredentialUrl() { return credentialUrl; }
    public LocalDate getIssuedAt() { return issuedAt; }
    public LocalDate getExpiresAt() { return expiresAt; }
}
