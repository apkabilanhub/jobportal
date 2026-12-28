package com.talentra.portal.applications;

import com.talentra.portal.applications.ApplicationWorkspaceService.MessageResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
public class ApplicationWorkspaceController {
    private final ApplicationWorkspaceService service;
    public ApplicationWorkspaceController(ApplicationWorkspaceService service) { this.service = service; }

    @GetMapping("/applications/{id}/timeline")
    public List<ApplicationHistoryStore.Event> timeline(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return service.timeline(UUID.fromString(jwt.getSubject()), id);
    }

    @GetMapping("/applications/{id}/messages")
    public List<MessageResponse> thread(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return service.thread(UUID.fromString(jwt.getSubject()), id);
    }
    @PostMapping("/applications/{id}/messages") @ResponseStatus(HttpStatus.CREATED)
    public MessageResponse send(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody MessageRequest request) {
        return service.send(UUID.fromString(jwt.getSubject()), id, request.messageText());
    }
    @GetMapping("/recruiters/shortlist")
    public List<UUID> shortlist(@AuthenticationPrincipal Jwt jwt) { return service.shortlist(UUID.fromString(jwt.getSubject())); }
    @PutMapping("/recruiters/shortlist/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void setShortlist(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestBody ShortlistRequest request) {
        service.setShortlist(UUID.fromString(jwt.getSubject()), id, request.saved());
    }
    public record MessageRequest(@NotBlank @Size(max = 3000) String messageText) {}
    public record ShortlistRequest(boolean saved) {}
}
