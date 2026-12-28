package com.talentra.portal.applications;

import com.talentra.portal.applications.ApplicationDtos.ApplicationResponse;
import com.talentra.portal.applications.ApplicationDtos.ApplyRequest;
import com.talentra.portal.applications.ApplicationDtos.StatusRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class ApplicationController {
    private final ApplicationService service;
    public ApplicationController(ApplicationService service) { this.service = service; }

    @PostMapping("/jobs/{jobId}/applications")
    public ApplicationResponse apply(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID jobId,
                                     @Valid @RequestBody ApplyRequest request) {
        return service.apply(UUID.fromString(jwt.getSubject()), jobId, request);
    }

    @GetMapping("/applications")
    public List<ApplicationResponse> list(@AuthenticationPrincipal Jwt jwt) {
        return service.list(UUID.fromString(jwt.getSubject()));
    }

    @PatchMapping("/applications/{applicationId}/status")
    public ApplicationResponse updateStatus(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID applicationId,
                                            @Valid @RequestBody StatusRequest request) {
        return service.updateStatus(UUID.fromString(jwt.getSubject()), applicationId, request);
    }

    @PatchMapping("/applications/{applicationId}/withdraw")
    public ApplicationResponse withdraw(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID applicationId) {
        return service.withdraw(UUID.fromString(jwt.getSubject()), applicationId);
    }
}
