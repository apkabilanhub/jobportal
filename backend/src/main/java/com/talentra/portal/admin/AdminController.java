package com.talentra.portal.admin;

import com.talentra.portal.accounts.AuthDtos.UserSummary;
import com.talentra.portal.companies.CompanyDtos.CompanyResponse;
import com.talentra.portal.companies.CompanyService.ReviewResponse;
import com.talentra.portal.jobs.JobDtos.JobResponse;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin")
public class AdminController {
    private final AdminService service;
    public AdminController(AdminService service) { this.service = service; }
    @GetMapping("/overview") public AdminService.PlatformOverview overview() { return service.overview(); }
    @GetMapping("/users") public List<UserSummary> users() { return service.users(); }
    @PatchMapping("/users/{id}/activation")
    public UserSummary activation(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                                  @RequestBody AdminService.ActivationRequest request) {
        return service.activation(UUID.fromString(jwt.getSubject()), id, request.active());
    }
    @GetMapping("/jobs/pending") public List<JobResponse> jobs() { return service.pendingJobs(); }
    @PatchMapping("/jobs/{id}/moderation")
    public JobResponse moderateJob(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                                   @Valid @RequestBody AdminService.JobModerationRequest request) {
        return service.moderateJob(UUID.fromString(jwt.getSubject()), id, request);
    }
    @PatchMapping("/companies/{id}/verification")
    public CompanyResponse verifyCompany(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                                         @RequestBody AdminService.ActivationRequest request) {
        return service.verifyCompany(UUID.fromString(jwt.getSubject()), id, request.active());
    }
    @GetMapping("/reviews/pending") public List<ReviewResponse> reviews() { return service.pendingReviews(); }
    @PatchMapping("/reviews/{id}/moderation")
    public ReviewResponse moderateReview(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                                         @Valid @RequestBody AdminService.ReviewModerationRequest request) {
        return service.moderateReview(UUID.fromString(jwt.getSubject()), id, request);
    }
    @GetMapping("/audit") public List<AdminService.AuditResponse> audit() { return service.auditLog(); }
}
