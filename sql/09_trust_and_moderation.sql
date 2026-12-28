USE job_portal;

CREATE TABLE IF NOT EXISTS company_trust (
    company_id INT PRIMARY KEY,
    verified BOOLEAN NOT NULL DEFAULT FALSE,
    reviewed_by INT NOT NULL,
    evidence VARCHAR(500) NOT NULL,
    reviewed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(company_id),
    FOREIGN KEY (reviewed_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS approved_job_sources (
    company_id INT NOT NULL,
    source_name VARCHAR(80) NOT NULL,
    source_host VARCHAR(253) NOT NULL,
    apply_host VARCHAR(253) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    reviewed_by INT NOT NULL,
    evidence VARCHAR(500) NOT NULL,
    reviewed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (company_id, source_name),
    FOREIGN KEY (company_id) REFERENCES companies(company_id),
    FOREIGN KEY (reviewed_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS job_trust_reports (
    report_id INT AUTO_INCREMENT PRIMARY KEY,
    job_id INT NOT NULL,
    reporter_id INT NOT NULL,
    reason VARCHAR(40) NOT NULL,
    details VARCHAR(1000) NOT NULL,
    status ENUM('PENDING', 'DISMISSED', 'HIDDEN') NOT NULL DEFAULT 'PENDING',
    reviewed_by INT NULL,
    review_note VARCHAR(500) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reviewed_at TIMESTAMP NULL,
    UNIQUE KEY uq_job_reporter (job_id, reporter_id),
    KEY idx_trust_report_status (status, created_at),
    FOREIGN KEY (job_id) REFERENCES job_postings(job_id),
    FOREIGN KEY (reporter_id) REFERENCES users(user_id),
    FOREIGN KEY (reviewed_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS job_trust_visibility (
    job_id INT PRIMARY KEY,
    hidden BOOLEAN NOT NULL DEFAULT FALSE,
    reviewed_by INT NOT NULL,
    note VARCHAR(500) NOT NULL,
    reviewed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (job_id) REFERENCES job_postings(job_id),
    FOREIGN KEY (reviewed_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS trust_audit_events (
    event_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    actor_id INT NOT NULL,
    action VARCHAR(40) NOT NULL,
    subject VARCHAR(160) NOT NULL,
    note VARCHAR(500) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (actor_id) REFERENCES users(user_id)
);
