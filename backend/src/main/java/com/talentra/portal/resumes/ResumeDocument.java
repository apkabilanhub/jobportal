package com.talentra.portal.resumes;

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
@Table(name = "resume_documents")
public class ResumeDocument {
    @Id private UUID id;
    @ManyToOne(optional = false) @JoinColumn(name = "account_id", nullable = false) private Account account;
    @Column(name = "display_name", nullable = false, length = 180) private String displayName;
    @Column(name = "stored_key", nullable = false, unique = true, length = 200) private String storedKey;
    @Column(name = "content_type", nullable = false, length = 120) private String contentType;
    @Column(name = "file_size", nullable = false) private long fileSize;
    @Column(nullable = false, length = 64) private String sha256;
    @Column(name = "extracted_text", columnDefinition = "text") private String extractedText;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @Column(name = "deleted_at") private Instant deletedAt;
    protected ResumeDocument() {}
    public ResumeDocument(Account account, String displayName, String storedKey, String contentType, long fileSize, String sha256,
                          String extractedText) {
        this.account = account; this.displayName = displayName; this.storedKey = storedKey;
        this.contentType = contentType; this.fileSize = fileSize; this.sha256 = sha256; this.extractedText = extractedText;
    }
    @PrePersist void beforeInsert() { if (id == null) id = UUID.randomUUID(); if (createdAt == null) createdAt = Instant.now(); }
    public UUID getId() { return id; }
    public Account getAccount() { return account; }
    public String getDisplayName() { return displayName; }
    public String getStoredKey() { return storedKey; }
    public String getContentType() { return contentType; }
    public long getFileSize() { return fileSize; }
    public String getSha256() { return sha256; }
    public String getExtractedText() { return extractedText; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getDeletedAt() { return deletedAt; }
    public void delete() { if (deletedAt == null) deletedAt = Instant.now(); }
}
