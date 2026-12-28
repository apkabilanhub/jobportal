package com.talentra.portal.profiles;

import com.talentra.portal.common.PageResponse;
import com.talentra.portal.profiles.ProfileDtos.PublicCandidateResponse;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/recruiters/candidates")
public class RecruiterCandidateController {
    private final CandidateProfileService service;
    public RecruiterCandidateController(CandidateProfileService service) { this.service = service; }

    @GetMapping
    public PageResponse<PublicCandidateResponse> search(@AuthenticationPrincipal Jwt jwt,
                                                @RequestParam(required = false) String skill,
                                                @RequestParam(required = false) String city,
                                                @RequestParam(required = false) String country,
                                                @RequestParam(required = false) Short minExperience,
                                                @RequestParam(required = false) Short maxExperience,
                                                @RequestParam(defaultValue = "0") int page,
                                                @RequestParam(defaultValue = "20") int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(size, 100));
        return PageResponse.from(service.searchCandidates(UUID.fromString(jwt.getSubject()), city, country, minExperience, maxExperience,
            skill, PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "experienceYears"))));
    }

    @GetMapping("/{candidateId}")
    public PublicCandidateResponse detail(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID candidateId) {
        return service.getPublicCandidate(UUID.fromString(jwt.getSubject()), candidateId);
    }
}
