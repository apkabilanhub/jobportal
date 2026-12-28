package com.talentra.portal.applications;

import com.talentra.portal.accounts.Account;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "recruiter_shortlists")
public class RecruiterShortlist {
    @Id private UUID id;
    @ManyToOne(optional = false) @JoinColumn(name = "recruiter_id") private Account recruiter;
    @ManyToOne(optional = false) @JoinColumn(name = "application_id") private JobApplication application;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    protected RecruiterShortlist() {}
    public RecruiterShortlist(Account recruiter, JobApplication application) {
        this.id = UUID.randomUUID(); this.recruiter = recruiter; this.application = application; this.createdAt = Instant.now();
    }
    public JobApplication getApplication() { return application; }
}
