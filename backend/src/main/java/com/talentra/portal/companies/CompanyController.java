package com.talentra.portal.companies;

import com.talentra.portal.companies.CompanyDtos.CompanyResponse;
import com.talentra.portal.companies.CompanyDtos.CreateCompanyRequest;
import com.talentra.portal.companies.CompanyDtos.UpdateCompanyProfileRequest;
import com.talentra.portal.companies.CompanyService.AddMemberRequest;
import com.talentra.portal.companies.CompanyService.MembershipResponse;
import com.talentra.portal.companies.CompanyService.ReviewRequest;
import com.talentra.portal.companies.CompanyService.ReviewResponse;
import com.talentra.portal.companies.CompanyService.CompanyIntelligenceResponse;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/companies")
public class CompanyController {
    private final CompanyService service;
    public CompanyController(CompanyService service) { this.service = service; }
    @GetMapping public List<CompanyResponse> list() { return service.list(); }
    @GetMapping("/{id}") public CompanyResponse get(@PathVariable UUID id) { return service.get(id); }
    @GetMapping("/slug/{slug}") public CompanyResponse getBySlug(@PathVariable String slug) { return service.getBySlug(slug); }
    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    public CompanyResponse create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CreateCompanyRequest request) {
        return service.create(UUID.fromString(jwt.getSubject()), request);
    }
    @PutMapping("/{id}/profile")
    public CompanyResponse updateProfile(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                                         @Valid @RequestBody UpdateCompanyProfileRequest request) {
        return service.updateProfile(UUID.fromString(jwt.getSubject()), id, request);
    }
    @PostMapping("/{id}/members")
    public MembershipResponse addMember(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                                        @Valid @RequestBody AddMemberRequest request) {
        return service.addMember(UUID.fromString(jwt.getSubject()), id, request);
    }
    @PostMapping("/{id}/reviews")
    public ReviewResponse review(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                                 @Valid @RequestBody ReviewRequest request) {
        return service.submitReview(UUID.fromString(jwt.getSubject()), id, request);
    }
    @GetMapping("/{id}/intelligence")
    public CompanyIntelligenceResponse intelligence(@PathVariable UUID id) { return service.intelligence(id); }
}
