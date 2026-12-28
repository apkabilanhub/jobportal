package com.talentra.portal.notifications;

import com.talentra.portal.accounts.Account;
import com.talentra.portal.applications.JobApplication;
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
@Table(name = "user_notifications")
public class UserNotification {
    @Id private UUID id;
    @ManyToOne(optional = false) @JoinColumn(name = "account_id", nullable = false) private Account account;
    @Column(name = "notification_type", nullable = false, length = 40) private String notificationType;
    @Column(nullable = false, length = 180) private String title;
    @Column(nullable = false, columnDefinition = "text") private String message;
    @ManyToOne @JoinColumn(name = "related_application_id") private JobApplication relatedApplication;
    @Column(name = "read_at") private Instant readAt;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    protected UserNotification() {}
    public UserNotification(Account account, String notificationType, String title, String message, JobApplication application) {
        this.account = account;
        this.notificationType = notificationType;
        this.title = title;
        this.message = message;
        this.relatedApplication = application;
    }
    @PrePersist void beforeInsert() {
        if (id == null) id = UUID.randomUUID();
        if (createdAt == null) createdAt = Instant.now();
    }
    public UUID getId() { return id; }
    public Account getAccount() { return account; }
    public String getNotificationType() { return notificationType; }
    public String getTitle() { return title; }
    public String getMessage() { return message; }
    public UUID getRelatedApplicationId() { return relatedApplication == null ? null : relatedApplication.getId(); }
    public Instant getReadAt() { return readAt; }
    public Instant getCreatedAt() { return createdAt; }
    public void markRead() { if (readAt == null) readAt = Instant.now(); }
}
