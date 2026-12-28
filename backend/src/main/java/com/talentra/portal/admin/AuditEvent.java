package com.talentra.portal.admin;

import com.talentra.portal.accounts.Account;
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
@Table(name = "audit_events")
public class AuditEvent {
    @Id private UUID id;
    @ManyToOne @JoinColumn(name = "actor_id") private Account actor;
    @Column(nullable = false, length = 80) private String action;
    @Column(name = "entity_type", nullable = false, length = 60) private String entityType;
    @Column(name = "entity_id") private UUID entityId;
    @Column(nullable = false, columnDefinition = "text") private String details;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    protected AuditEvent() {}
    public AuditEvent(Account actor, String action, String entityType, UUID entityId, String details) {
        this.actor = actor; this.action = action; this.entityType = entityType; this.entityId = entityId; this.details = details;
    }
    @PrePersist void beforeInsert() { if (id == null) id = UUID.randomUUID(); if (createdAt == null) createdAt = Instant.now(); }
    public UUID getId() { return id; }
    public Account getActor() { return actor; }
    public String getAction() { return action; }
    public String getEntityType() { return entityType; }
    public UUID getEntityId() { return entityId; }
    public String getDetails() { return details; }
    public Instant getCreatedAt() { return createdAt; }
}
