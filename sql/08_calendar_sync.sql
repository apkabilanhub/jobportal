USE job_portal;

CREATE TABLE IF NOT EXISTS calendar_sync_events (
    interview_id BIGINT NOT NULL,
    provider VARCHAR(16) NOT NULL,
    external_event_id VARCHAR(512),
    state VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    attempts INT NOT NULL DEFAULT 0,
    next_attempt_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_error VARCHAR(120),
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (interview_id, provider),
    INDEX idx_calendar_sync_pending (state, next_attempt_at),
    FOREIGN KEY (interview_id) REFERENCES interview_schedule(id)
);
