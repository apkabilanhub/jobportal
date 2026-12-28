package com.talentra.portal.profiles;

import com.talentra.portal.jobs.JobDtos.JobResponse;
import com.talentra.portal.jobs.JobRepository;
import com.talentra.portal.jobs.JobStatus;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@Service
public class CandidatePreferencesService {
    public static final Weights DEFAULTS = new Weights(40, 25, 15, 10, 10, 0);
    private final CandidateProfileService profiles;
    private final JobRepository jobs;
    private final JdbcTemplate database;
    public CandidatePreferencesService(CandidateProfileService profiles, JobRepository jobs, JdbcTemplate database) {
        this.profiles = profiles; this.jobs = jobs; this.database = database;
    }
    public record Weights(int skills, int experience, int education, int location, int salary, int activity) {
        public int total() { return skills + experience + education + location + salary + activity; }
    }
    @Transactional(readOnly = true)
    public Weights get(UUID account) {
        profiles.get(account);
        return database.query("SELECT skills, experience, education, location, salary, activity FROM candidate_match_preferences WHERE account_id = ?",
            (rs, n) -> new Weights(rs.getInt(1), rs.getInt(2), rs.getInt(3), rs.getInt(4), rs.getInt(5), rs.getInt(6)), account)
            .stream().findFirst().orElse(DEFAULTS);
    }
    @Transactional
    public Weights update(UUID account, Weights weights) {
        profiles.get(account);
        if (weights == null || weights.total() <= 0 || java.util.stream.IntStream.of(weights.skills(), weights.experience(),
            weights.education(), weights.location(), weights.salary(), weights.activity()).anyMatch(v -> v < 0 || v > 100)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Weights must be between 0 and 100 and have a positive total");
        }
        database.update("""
            INSERT INTO candidate_match_preferences(account_id, skills, experience, education, location, salary, activity)
            VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (account_id) DO UPDATE SET skills = EXCLUDED.skills,
            experience = EXCLUDED.experience, education = EXCLUDED.education, location = EXCLUDED.location,
            salary = EXCLUDED.salary, activity = EXCLUDED.activity
            """, account, weights.skills(), weights.experience(), weights.education(), weights.location(), weights.salary(), weights.activity());
        return weights;
    }
    @Transactional(readOnly = true)
    public List<JobResponse> saved(UUID account) {
        profiles.get(account);
        List<UUID> ids = database.query("SELECT job_id FROM saved_jobs WHERE account_id = ? ORDER BY saved_at DESC",
            (rs, n) -> rs.getObject(1, UUID.class), account);
        return ids.stream().map(jobs::findById).flatMap(java.util.Optional::stream)
            .filter(job -> job.getStatus() == JobStatus.OPEN && (job.getExpiresAt() == null || job.getExpiresAt().isAfter(java.time.Instant.now())))
            .map(JobResponse::from).toList();
    }
    @Transactional
    public void save(UUID account, UUID jobId, boolean saved) {
        profiles.get(account);
        if (saved) {
            var job = jobs.findById(jobId).filter(item -> item.getStatus() == JobStatus.OPEN &&
                (item.getExpiresAt() == null || item.getExpiresAt().isAfter(java.time.Instant.now())))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Open job not found"));
            database.update("INSERT INTO saved_jobs(account_id, job_id) VALUES (?, ?) ON CONFLICT DO NOTHING", account, job.getId());
        } else database.update("DELETE FROM saved_jobs WHERE account_id = ? AND job_id = ?", account, jobId);
    }
    public List<String> savedTitles(UUID account) {
        return database.query("SELECT j.title FROM saved_jobs s JOIN job_postings j ON j.id = s.job_id WHERE s.account_id = ?",
            (rs, n) -> rs.getString(1), account);
    }
}
