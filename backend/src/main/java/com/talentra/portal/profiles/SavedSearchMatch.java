package com.talentra.portal.profiles;

import com.talentra.portal.jobs.JobPosting;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "saved_search_matches")
@IdClass(SavedSearchMatch.Key.class)
public class SavedSearchMatch {
    @Id @Column(name = "saved_search_id") private UUID savedSearchId;
    @Id @Column(name = "job_id") private UUID jobId;
    @ManyToOne(optional = false) @JoinColumn(name = "saved_search_id", insertable = false, updatable = false) private SavedSearch savedSearch;
    @ManyToOne(optional = false) @JoinColumn(name = "job_id", insertable = false, updatable = false) private JobPosting job;
    @Column(name = "matched_at", nullable = false) private Instant matchedAt;
    protected SavedSearchMatch() {}
    public SavedSearchMatch(SavedSearch savedSearch, JobPosting job) {
        this.savedSearch = savedSearch; this.job = job; this.savedSearchId = savedSearch.getId(); this.jobId = job.getId();
    }
    @PrePersist void beforeInsert() { if (matchedAt == null) matchedAt = Instant.now(); }
    public static class Key implements Serializable {
        public UUID savedSearchId;
        public UUID jobId;
        public Key() {}
        public Key(UUID savedSearchId, UUID jobId) { this.savedSearchId = savedSearchId; this.jobId = jobId; }
        @Override public boolean equals(Object other) { return other instanceof Key key && Objects.equals(savedSearchId, key.savedSearchId) && Objects.equals(jobId, key.jobId); }
        @Override public int hashCode() { return Objects.hash(savedSearchId, jobId); }
    }
}
