package com.talentra.portal.profiles;

import com.talentra.portal.profiles.ProfileDtos.RecommendedJob;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/recommendations/jobs")
public class RecommendationController {
    private final RecommendationService service;
    public RecommendationController(RecommendationService service) { this.service = service; }
    @GetMapping
    public List<RecommendedJob> recommend(@AuthenticationPrincipal Jwt jwt, @RequestParam(defaultValue = "20") int size) {
        return service.recommend(UUID.fromString(jwt.getSubject()), size);
    }
}
