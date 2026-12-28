package com.talentra.portal.interviews;

import com.talentra.portal.interviews.InterviewService.CalendarInvite;
import com.talentra.portal.interviews.InterviewService.CandidateResponseRequest;
import com.talentra.portal.interviews.InterviewService.InterviewResponse;
import com.talentra.portal.interviews.InterviewService.ScheduleRequest;
import jakarta.validation.Valid;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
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
@RequestMapping("/api/v1/interviews")
public class InterviewController {
    private final InterviewService service;
    public InterviewController(InterviewService service) { this.service = service; }
    @GetMapping public List<InterviewResponse> list(@AuthenticationPrincipal Jwt jwt) {
        return service.list(UUID.fromString(jwt.getSubject()));
    }
    @PostMapping("/applications/{applicationId}")
    public InterviewResponse schedule(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID applicationId,
                                      @Valid @RequestBody ScheduleRequest request) {
        return service.schedule(UUID.fromString(jwt.getSubject()), applicationId, request);
    }
    @PatchMapping("/{id}/response")
    public InterviewResponse respond(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                                     @Valid @RequestBody CandidateResponseRequest request) {
        return service.respond(UUID.fromString(jwt.getSubject()), id, request.response());
    }
    @PatchMapping("/{id}/cancel")
    public InterviewResponse cancel(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return service.cancel(UUID.fromString(jwt.getSubject()), id);
    }
    @GetMapping(value = "/{id}/calendar", produces = "text/calendar")
    public ResponseEntity<byte[]> calendar(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        CalendarInvite invite = service.calendar(UUID.fromString(jwt.getSubject()), id);
        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType("text/calendar; charset=UTF-8"))
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"interview.ics\"")
            .body(invite.content().getBytes(StandardCharsets.UTF_8));
    }
}
