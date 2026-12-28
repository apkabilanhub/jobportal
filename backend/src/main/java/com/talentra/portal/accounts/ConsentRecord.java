package com.talentra.portal.accounts;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "consent_records")
public class ConsentRecord {
    @Id private UUID id;
    @ManyToOne(optional = false) @JoinColumn(name = "account_id", nullable = false) private Account account;
    @Column(name = "consent_type", nullable = false, length = 40) private String consentType;
    @Column(nullable = false, length = 40) private String version;
    @Column(nullable = false) private boolean accepted;
    @Column(name = "recorded_at", nullable = false) private Instant recordedAt;
    protected ConsentRecord() {}
    public ConsentRecord(Account account, String consentType, String version, boolean accepted) {
        this.account = account; this.consentType = consentType; this.version = version; this.accepted = accepted;
    }
    @PrePersist void beforeInsert() { if (id == null) id = UUID.randomUUID(); if (recordedAt == null) recordedAt = Instant.now(); }
    public UUID getId() { return id; }
    public Account getAccount() { return account; }
    public String getConsentType() { return consentType; }
    public String getVersion() { return version; }
    public boolean isAccepted() { return accepted; }
    public Instant getRecordedAt() { return recordedAt; }
}
