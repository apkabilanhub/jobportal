package com.talentra.portal.ai;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/ai")
public class AiController {
    private final AiService service;
    public AiController(AiService service) { this.service = service; }

    @PostMapping("/jobs/{jobId}/match")
    public AiDtos.JobMatchResponse match(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID jobId,
                                         @RequestBody AiDtos.JobMatchRequest request) {
        requireCandidate(jwt);
        return service.match(jobId, request.candidateSkills());
    }

    @PostMapping("/jobs/summary")
    public AiDtos.TextResponse summarize(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody DescriptionRequest request) {
        requireCandidate(jwt);
        return service.summarize(request.description());
    }

    @PostMapping("/resume-analysis")
    public AiDtos.TextResponse resumeAnalysis(@AuthenticationPrincipal Jwt jwt,
                                              @Valid @RequestBody AiDtos.ResumeAnalysisRequest request) {
        requireCandidate(jwt);
        return service.analyzeResume(request);
    }

    @PostMapping("/interview-questions")
    public AiDtos.TextResponse interviewQuestions(@AuthenticationPrincipal Jwt jwt,
                                                  @Valid @RequestBody DescriptionRequest request) {
        requireCandidate(jwt);
        return service.interviewQuestions(request.description());
    }

    private static void requireCandidate(Jwt jwt) {
        if (jwt == null || jwt.getClaimAsStringList("roles") == null
            || !jwt.getClaimAsStringList("roles").contains("ROLE_CANDIDATE")) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.FORBIDDEN,
                "Candidate access is required");
        }
    }

    public record DescriptionRequest(@NotBlank @Size(max = 20000) String description) {}
}
