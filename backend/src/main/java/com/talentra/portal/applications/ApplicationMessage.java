package com.talentra.portal.applications;

import com.talentra.portal.accounts.Account;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "application_messages")
public class ApplicationMessage {
    @Id private UUID id;
    @ManyToOne(optional = false) @JoinColumn(name = "application_id") private JobApplication application;
    @ManyToOne(optional = false) @JoinColumn(name = "sender_id") private Account sender;
    @Column(name = "message_text", nullable = false, length = 3000) private String messageText;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    protected ApplicationMessage() {}
    public ApplicationMessage(JobApplication application, Account sender, String text) {
        this.id = UUID.randomUUID(); this.application = application; this.sender = sender;
        this.messageText = text; this.createdAt = Instant.now();
    }
    public UUID getId() { return id; }
    public Account getSender() { return sender; }
    public String getMessageText() { return messageText; }
    public Instant getCreatedAt() { return createdAt; }
}
