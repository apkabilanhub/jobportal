package com.talentra.portal.jobs;

import com.talentra.portal.common.PageResponse;
import com.talentra.portal.jobs.JobDtos.JobRequest;
import com.talentra.portal.jobs.JobDtos.JobResponse;
import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/jobs")
public class JobController {
    private final JobService service;
    public JobController(JobService service) { this.service = service; }

    @GetMapping
    public PageResponse<JobResponse> discover(
        @RequestParam(required = false) String q,
        @RequestParam(required = false) String country,
        @RequestParam(required = false) String city,
        @RequestParam(required = false) String currency,
        @RequestParam(required = false) BigDecimal salaryMin,
        @RequestParam(required = false) BigDecimal salaryMax,
        @RequestParam(required = false) EmploymentType employmentType,
        @RequestParam(required = false) WorkMode workMode,
        @RequestParam(required = false) String skills,
        @RequestParam(required = false) Short experienceMin,
        @RequestParam(required = false) Short experienceMax,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size,
        @RequestParam(defaultValue = "date") String sortBy,
        @RequestParam(defaultValue = "desc") String direction
    ) {
        return PageResponse.from(service.discover(q, country, city, currency, salaryMin, salaryMax, employmentType, workMode,
            skills, experienceMin, experienceMax, page, size, sortBy, direction));
    }

    @GetMapping("/suggestions")
    public java.util.List<JobService.JobSuggestion> suggestions(@RequestParam String q,
                                                                 @RequestParam(defaultValue = "10") int limit) {
        return service.suggest(q, limit);
    }

    @GetMapping("/{id}")
    public JobResponse get(@PathVariable UUID id) { return service.get(id); }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public JobResponse create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody JobRequest request) {
        return service.create(UUID.fromString(jwt.getSubject()), request);
    }

    @PutMapping("/{id}")
    public JobResponse update(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody JobRequest request) {
        return service.update(UUID.fromString(jwt.getSubject()), id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void close(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        service.close(UUID.fromString(jwt.getSubject()), id);
    }
}
