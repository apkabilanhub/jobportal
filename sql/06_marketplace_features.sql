USE job_portal;

CREATE TABLE IF NOT EXISTS candidate_match_preferences (
    candidate_id INT PRIMARY KEY,
    weights JSON NOT NULL,
    FOREIGN KEY (candidate_id) REFERENCES candidates(candidate_id)
);

CREATE TABLE IF NOT EXISTS organisation_company (
    organisation_id INT PRIMARY KEY,
    company_id INT NOT NULL UNIQUE,
    FOREIGN KEY (organisation_id) REFERENCES organisations(organisation_id),
    FOREIGN KEY (company_id) REFERENCES companies(company_id)
);

INSERT IGNORE INTO organisation_company (organisation_id, company_id)
SELECT o.organisation_id, c.company_id FROM organisations o
JOIN employers e ON e.employer_id = o.employer_id
JOIN companies c ON LOWER(TRIM(c.company_name)) = LOWER(TRIM(e.company_name));

CREATE TABLE IF NOT EXISTS job_listing_sources (
    job_id INT PRIMARY KEY,
    source_name VARCHAR(80) NOT NULL,
    external_id VARCHAR(150) NOT NULL,
    source_url VARCHAR(2048) NOT NULL,
    apply_url VARCHAR(2048) NOT NULL,
    listing_location VARCHAR(200) NOT NULL,
    currency_code CHAR(3) NULL,
    expires_on DATE NOT NULL,
    imported_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_listing_source (source_name, external_id),
    FOREIGN KEY (job_id) REFERENCES job_postings(job_id)
);

CREATE TABLE IF NOT EXISTS interview_responses (
    interview_id BIGINT PRIMARY KEY,
    response_status VARCHAR(20) NOT NULL,
    responded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (interview_id) REFERENCES interview_schedule(id)
);

CREATE TABLE IF NOT EXISTS application_messages (
    message_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    application_id INT NOT NULL,
    sender_user_id INT NOT NULL,
    message_text VARCHAR(3000) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_application_messages (application_id, message_id),
    FOREIGN KEY (application_id) REFERENCES applications(application_id),
    FOREIGN KEY (sender_user_id) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS recruiter_shortlist (
    user_id INT NOT NULL,
    application_id INT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, application_id),
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (application_id) REFERENCES applications(application_id)
);

CREATE TABLE IF NOT EXISTS job_alert_matches (
    job_alert_id INT NOT NULL,
    job_id INT NOT NULL,
    matched_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (job_alert_id, job_id),
    FOREIGN KEY (job_alert_id) REFERENCES job_alerts(job_alert_id) ON DELETE CASCADE,
    FOREIGN KEY (job_id) REFERENCES job_postings(job_id)
);
