package com.talentra.portal.interviews;

import com.talentra.portal.accounts.Account;
import com.talentra.portal.applications.JobApplication;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "scheduled_interviews")
public class ScheduledInterview {
    @Id private UUID id;
    @ManyToOne(optional = false) @JoinColumn(name = "application_id", nullable = false) private JobApplication application;
    @ManyToOne(optional = false) @JoinColumn(name = "organizer_id", nullable = false) private Account organizer;
    @Column(name = "starts_at", nullable = false) private Instant startsAt;
    @Column(name = "duration_minutes", nullable = false) private Short durationMinutes;
    @Column(nullable = false, length = 80) private String timezone;
    @Column(name = "meeting_url", length = 1000) private String meetingUrl;
    @Column(columnDefinition = "text") private String notes;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 16) private InterviewStatus status = InterviewStatus.SCHEDULED;
    @Enumerated(EnumType.STRING) @Column(name = "candidate_response", nullable = false, length = 16) private CandidateResponse candidateResponse = CandidateResponse.PENDING;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @Column(name = "reminder_sent_at") private Instant reminderSentAt;
    protected ScheduledInterview() {}
    public ScheduledInterview(JobApplication application, Account organizer, Instant startsAt, Short durationMinutes,
                              String timezone, String meetingUrl, String notes) {
        this.application = application; this.organizer = organizer; this.startsAt = startsAt;
        this.durationMinutes = durationMinutes; this.timezone = timezone; this.meetingUrl = meetingUrl; this.notes = notes;
    }
    @PrePersist void beforeInsert() { if (id == null) id = UUID.randomUUID(); if (createdAt == null) createdAt = Instant.now(); }
    public UUID getId() { return id; }
    public JobApplication getApplication() { return application; }
    public Account getOrganizer() { return organizer; }
    public Instant getStartsAt() { return startsAt; }
    public Short getDurationMinutes() { return durationMinutes; }
    public String getTimezone() { return timezone; }
    public String getMeetingUrl() { return meetingUrl; }
    public String getNotes() { return notes; }
    public InterviewStatus getStatus() { return status; }
    public CandidateResponse getCandidateResponse() { return candidateResponse; }
    public Instant getReminderSentAt() { return reminderSentAt; }
    public void markReminderSent() { this.reminderSentAt = Instant.now(); }
    public void cancel() { status = InterviewStatus.CANCELLED; }
    public void respond(CandidateResponse response) { candidateResponse = response; }
}
