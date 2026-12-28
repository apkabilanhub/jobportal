package com.talentra.portal.profiles;

import com.talentra.portal.applications.ApplicationRepository;
import com.talentra.portal.jobs.JobDtos.JobResponse;
import com.talentra.portal.jobs.JobService;
import com.talentra.portal.jobs.WorkMode;
import com.talentra.portal.profiles.CandidatePreferencesService.Weights;
import com.talentra.portal.profiles.ProfileDtos.ProfileResponse;
import com.talentra.portal.profiles.ProfileDtos.RecommendedJob;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class RecommendationService {
    private final CandidateProfileService profiles;
    private final JobService jobs;
    private final CandidatePreferencesService preferences;
    private final ApplicationRepository applications;
    public RecommendationService(CandidateProfileService profiles, JobService jobs,
                                 CandidatePreferencesService preferences, ApplicationRepository applications) {
        this.profiles = profiles; this.jobs = jobs; this.preferences = preferences; this.applications = applications;
    }

    @Transactional(readOnly = true)
    public List<RecommendedJob> recommend(UUID accountId, int size) {
        if (size < 1 || size > 100) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Size must be between 1 and 100");
        ProfileResponse profile = profiles.get(accountId);
        Weights weights = preferences.get(accountId);
        List<String> history = new ArrayList<>(preferences.savedTitles(accountId));
        applications.findByCandidateIdOrderByAppliedAtDesc(accountId).forEach(row -> history.add(row.getJob().getTitle()));
        List<RecommendedJob> results = new ArrayList<>();
        int page = 0, totalPages;
        do {
            var found = jobs.discover(null, null, null, null, null, null, null, null, null, page++, 100, "date", "desc");
            totalPages = found.getTotalPages();
            found.forEach(job -> results.add(score(profile, job, weights, history)));
        } while (page < totalPages);
        return results.stream().sorted(java.util.Comparator.comparingInt(RecommendedJob::score).reversed()
            .thenComparing(item -> item.job().createdAt(), java.util.Comparator.reverseOrder()))
            .limit(size).toList();
    }

    static RecommendedJob score(ProfileResponse profile, JobResponse job, Weights weights, List<String> history) {
        Set<String> candidateSkills = new LinkedHashSet<>();
        profile.skills().forEach(skill -> candidateSkills.add(skill.toLowerCase(Locale.ROOT)));
        Set<String> matched = new LinkedHashSet<>(), missing = new LinkedHashSet<>();
        job.requiredSkills().stream().sorted().forEach(skill -> {
            if (candidateSkills.contains(skill.toLowerCase(Locale.ROOT))) matched.add(skill);
            else missing.add(skill);
        });
        int skills = job.requiredSkills().isEmpty() ? 0 : Math.round(100f * matched.size() / job.requiredSkills().size());
        int location = 0;
        if (profile.country() != null && profile.country().equalsIgnoreCase(job.country())) location = 100;
        else if (profile.city() != null && job.city() != null && profile.city().equalsIgnoreCase(job.city())) location = 100;
        else if (profile.remotePreferred() && job.workMode() == WorkMode.REMOTE) location = 100;
        int experience = 0;
        if (profile.experienceYears() != null) {
            if (job.experienceMinYears() == null || profile.experienceYears() >= job.experienceMinYears()) experience = 100;
            else if (profile.experienceYears() + 1 >= job.experienceMinYears()) experience = 50;
        }
        String description = (job.title() + " " + job.description()).toLowerCase(Locale.ROOT);
        int education = profile.educations().stream().anyMatch(item ->
            (item.degree() != null && description.contains(item.degree().toLowerCase(Locale.ROOT))) ||
            (item.fieldOfStudy() != null && description.contains(item.fieldOfStudy().toLowerCase(Locale.ROOT)))) ? 100 : 0;
        int salary = 0;
        if (profile.desiredCurrency() != null && profile.desiredCurrency().equalsIgnoreCase(job.currency())
            && profile.desiredSalaryMin() != null && profile.desiredSalaryMax() != null
            && salaryRangesOverlap(profile.desiredSalaryMin(), profile.desiredSalaryMax(), job.salaryMin(), job.salaryMax())) salary = 100;
        Set<String> terms = words(job.title());
        int activity = history.isEmpty() || terms.isEmpty() ? 50 : history.stream().map(RecommendationService::words)
            .mapToInt(previous -> (int) Math.round(100.0 * terms.stream().filter(previous::contains).count() / terms.size()))
            .max().orElse(50);
        Map<String, Integer> factors = new LinkedHashMap<>();
        factors.put("skills", skills); factors.put("experience", experience); factors.put("education", education);
        factors.put("location", location); factors.put("salary", salary); factors.put("activity", activity);
        int weighted = skills * weights.skills() + experience * weights.experience() + education * weights.education()
            + location * weights.location() + salary * weights.salary() + activity * weights.activity();
        int score = Math.round((float) weighted / weights.total());
        return new RecommendedJob(job, score, Set.copyOf(matched), Set.copyOf(missing),
            "Weighted scores use skills, experience, education mentioned in the role, location, same-currency salary and saved or applied role titles.",
            Map.copyOf(factors));
    }

    private static Set<String> words(String text) {
        if (text == null) return Set.of();
        Set<String> result = new LinkedHashSet<>();
        for (String word : text.toLowerCase(Locale.ROOT).split("[^a-z0-9]+")) if (!word.isBlank()) result.add(word);
        return result;
    }
    private static boolean salaryRangesOverlap(BigDecimal preferredMin, BigDecimal preferredMax,
                                               BigDecimal jobMin, BigDecimal jobMax) {
        return (jobMax == null || jobMax.compareTo(preferredMin) >= 0)
            && (jobMin == null || jobMin.compareTo(preferredMax) <= 0);
    }
}
