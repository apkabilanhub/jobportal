package com.talentra.portal.profiles;

import com.talentra.portal.jobs.JobDtos.JobResponse;
import com.talentra.portal.profiles.CandidatePreferencesService.Weights;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/candidates/me")
public class CandidatePreferencesController {
    private final CandidatePreferencesService service;
    public CandidatePreferencesController(CandidatePreferencesService service) { this.service = service; }
    @GetMapping("/match-preferences") public Weights weights(@AuthenticationPrincipal Jwt jwt) { return service.get(UUID.fromString(jwt.getSubject())); }
    @PutMapping("/match-preferences") public Weights update(@AuthenticationPrincipal Jwt jwt, @RequestBody Weights weights) {
        return service.update(UUID.fromString(jwt.getSubject()), weights);
    }
    @GetMapping("/saved-jobs") public List<JobResponse> saved(@AuthenticationPrincipal Jwt jwt) { return service.saved(UUID.fromString(jwt.getSubject())); }
    @PutMapping("/saved-jobs/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void save(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestBody SavedRequest request) {
        service.save(UUID.fromString(jwt.getSubject()), id, request.saved());
    }
    public record SavedRequest(boolean saved) {}
}
