package com.talentra.portal.profiles;

import com.talentra.portal.jobs.JobCreatedEvent;
import com.talentra.portal.jobs.JobPosting;
import com.talentra.portal.jobs.JobRepository;
import com.talentra.portal.notifications.NotificationService;
import java.math.BigDecimal;
import java.util.Locale;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
public class SavedSearchAlertListener {
    private final JobRepository jobs;
    private final SavedSearchRepository searches;
    private final SavedSearchMatchRepository matches;
    private final NotificationService notifications;

    public SavedSearchAlertListener(JobRepository jobs, SavedSearchRepository searches,
                                    SavedSearchMatchRepository matches, NotificationService notifications) {
        this.jobs = jobs;
        this.searches = searches;
        this.matches = matches;
        this.notifications = notifications;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onJobCreated(JobCreatedEvent event) {
        JobPosting job = jobs.findById(event.jobId()).orElse(null);
        if (job == null) return;
        for (SavedSearch search : searches.findAll()) {
            if (!matches(search, job) || matches.existsBySavedSearchIdAndJobId(search.getId(), job.getId())) continue;
            matches.save(new SavedSearchMatch(search, job));
            notifications.jobAlert(search.getAccount(), job.getTitle() + " at " + job.getCompany().getName(), search.isNotifyEmail());
        }
    }

    private static boolean matches(SavedSearch search, JobPosting job) {
        if (has(search.getCountry()) && !equalsIgnoreCase(search.getCountry(), job.getCountry())) return false;
        if (has(search.getCity()) && !contains(job.getCity(), search.getCity())) return false;
        if (has(search.getEmploymentType()) && !search.getEmploymentType().equals(job.getEmploymentType().name())) return false;
        if (has(search.getWorkMode()) && !search.getWorkMode().equals(job.getWorkMode().name())) return false;
        if (!salaryMatches(search, job)) return false;
        if (!has(search.getQueryText())) return true;
        String searchable = (job.getTitle() + " " + job.getDescription() + " " + safe(job.getResponsibilities()) + " "
            + job.getCompany().getName() + " " + String.join(" ", job.getRequiredSkills())).toLowerCase(Locale.ROOT);
        return searchable.contains(search.getQueryText().trim().toLowerCase(Locale.ROOT));
    }

    private static boolean salaryMatches(SavedSearch search, JobPosting job) {
        if (search.getSalaryMin() == null && search.getSalaryMax() == null) return true;
        if (!equalsIgnoreCase(search.getCurrency(), job.getCurrency())) return false;
        BigDecimal jobMin = job.getSalaryMin();
        BigDecimal jobMax = job.getSalaryMax();
        return !(search.getSalaryMin() != null && jobMax != null && jobMax.compareTo(search.getSalaryMin()) < 0)
            && !(search.getSalaryMax() != null && jobMin != null && jobMin.compareTo(search.getSalaryMax()) > 0);
    }

    private static boolean contains(String value, String expected) {
        return value != null && value.toLowerCase(Locale.ROOT).contains(expected.trim().toLowerCase(Locale.ROOT));
    }
    private static boolean equalsIgnoreCase(String value, String expected) {
        return value != null && expected != null && value.equalsIgnoreCase(expected);
    }
    private static boolean has(String value) { return value != null && !value.isBlank(); }
    private static String safe(String value) { return value == null ? "" : value; }
}
