package com.talentra.portal.admin;

import com.talentra.portal.admin.ContentReportService.ReportRequest;
import com.talentra.portal.admin.ContentReportService.ReportResponse;
import com.talentra.portal.admin.ContentReportService.ReviewRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class ContentReportController {
    private final ContentReportService service;
    public ContentReportController(ContentReportService service) { this.service = service; }
    @PostMapping("/api/v1/reports") @ResponseStatus(HttpStatus.CREATED)
    public ReportResponse report(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ReportRequest request) {
        return service.submit(UUID.fromString(jwt.getSubject()), request);
    }
    @GetMapping("/api/v1/admin/reports/pending")
    public List<ReportResponse> pending(@AuthenticationPrincipal Jwt jwt) {
        return service.pending(UUID.fromString(jwt.getSubject()));
    }
    @PatchMapping("/api/v1/admin/reports/{id}")
    public ReportResponse review(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody ReviewRequest request) {
        return service.review(UUID.fromString(jwt.getSubject()), id, request);
    }
}
