package com.talentra.portal.profiles;

import com.talentra.portal.profiles.ProfileDtos.ProfileResponse;
import com.talentra.portal.profiles.ProfileDtos.UpdateProfileDetailsRequest;
import com.talentra.portal.profiles.ProfileDtos.UpdateProfileRequest;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/candidates/me/profile")
public class CandidateProfileController {
    private final CandidateProfileService service;
    public CandidateProfileController(CandidateProfileService service) { this.service = service; }
    @GetMapping
    public ProfileResponse get(@AuthenticationPrincipal Jwt jwt) { return service.get(UUID.fromString(jwt.getSubject())); }
    @PutMapping
    public ProfileResponse update(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody UpdateProfileRequest request) {
        return service.update(UUID.fromString(jwt.getSubject()), request);
    }
    @PutMapping("/details")
    public ProfileResponse updateDetails(@AuthenticationPrincipal Jwt jwt,
                                         @Valid @RequestBody UpdateProfileDetailsRequest request) {
        return service.updateDetails(UUID.fromString(jwt.getSubject()), request);
    }
}
