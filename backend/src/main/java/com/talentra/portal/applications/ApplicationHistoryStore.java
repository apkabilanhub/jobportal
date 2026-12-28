package com.talentra.portal.applications;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class ApplicationHistoryStore {
    private final JdbcTemplate database;
    public ApplicationHistoryStore(JdbcTemplate database) { this.database = database; }
    public void append(UUID application, ApplicationStatus previous, ApplicationStatus status) {
        database.update("INSERT INTO application_status_history(id, application_id, previous_status, status) VALUES (?, ?, ?, ?)",
            UUID.randomUUID(), application, previous == null ? null : previous.name(), status.name());
    }
    public List<Event> list(UUID application) {
        return database.query("SELECT previous_status, status, changed_at FROM application_status_history WHERE application_id = ? ORDER BY changed_at, id",
            (rs, n) -> new Event(rs.getString(1), rs.getString(2), rs.getTimestamp(3).toInstant()), application);
    }
    public record Event(String previousStatus, String status, Instant changedAt) {}
}
