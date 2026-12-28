package com.talentra.portal.notifications;

import com.talentra.portal.accounts.Account;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapsId;
import jakarta.persistence.OneToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "notification_preferences")
public class NotificationPreference {
    @Id @Column(name = "account_id") private UUID accountId;
    @MapsId @OneToOne(optional = false) @JoinColumn(name = "account_id", nullable = false) private Account account;
    @Column(name = "email_enabled", nullable = false) private boolean emailEnabled = true;
    @Column(name = "in_app_enabled", nullable = false) private boolean inAppEnabled = true;
    @Column(name = "application_updates", nullable = false) private boolean applicationUpdates = true;
    @Column(name = "job_alerts", nullable = false) private boolean jobAlerts = true;
    @Column(name = "interview_reminders", nullable = false) private boolean interviewReminders = true;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt;
    protected NotificationPreference() {}
    public NotificationPreference(Account account) { this.account = account; }
    @PrePersist void beforeInsert() { if (updatedAt == null) updatedAt = Instant.now(); }
    @PreUpdate void beforeUpdate() { updatedAt = Instant.now(); }
    public void update(boolean emailEnabled, boolean inAppEnabled, boolean applicationUpdates,
                       boolean jobAlerts, boolean interviewReminders) {
        this.emailEnabled = emailEnabled;
        this.inAppEnabled = inAppEnabled;
        this.applicationUpdates = applicationUpdates;
        this.jobAlerts = jobAlerts;
        this.interviewReminders = interviewReminders;
    }
    public UUID getAccountId() { return accountId; }
    public boolean isEmailEnabled() { return emailEnabled; }
    public boolean isInAppEnabled() { return inAppEnabled; }
    public boolean isApplicationUpdates() { return applicationUpdates; }
    public boolean isJobAlerts() { return jobAlerts; }
    public boolean isInterviewReminders() { return interviewReminders; }
}
