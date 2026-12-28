package com.talentra.portal.notifications;

import com.talentra.portal.notifications.NotificationService.NotificationResponse;
import com.talentra.portal.notifications.NotificationService.PreferenceRequest;
import com.talentra.portal.notifications.NotificationService.PreferenceResponse;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/notifications")
public class NotificationController {
    private final NotificationService service;
    public NotificationController(NotificationService service) { this.service = service; }
    @GetMapping public List<NotificationResponse> list(@AuthenticationPrincipal Jwt jwt) {
        return service.list(UUID.fromString(jwt.getSubject()));
    }
    @PatchMapping("/{id}/read") public NotificationResponse markRead(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return service.markRead(UUID.fromString(jwt.getSubject()), id);
    }
    @GetMapping("/preferences") public PreferenceResponse getPreferences(@AuthenticationPrincipal Jwt jwt) {
        return service.getPreferences(UUID.fromString(jwt.getSubject()));
    }
    @PutMapping("/preferences") public PreferenceResponse updatePreferences(@AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody PreferenceRequest request) {
        return service.updatePreferences(UUID.fromString(jwt.getSubject()), request);
    }
}
