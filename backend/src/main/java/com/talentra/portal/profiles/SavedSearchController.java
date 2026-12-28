package com.talentra.portal.profiles;

import com.talentra.portal.profiles.SavedSearchService.SavedSearchRequest;
import com.talentra.portal.profiles.SavedSearchService.SavedSearchResponse;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/saved-searches")
public class SavedSearchController {
    private final SavedSearchService service;
    public SavedSearchController(SavedSearchService service) { this.service = service; }
    @GetMapping public List<SavedSearchResponse> list(@AuthenticationPrincipal Jwt jwt) {
        return service.list(UUID.fromString(jwt.getSubject()));
    }
    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    public SavedSearchResponse create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody SavedSearchRequest request) {
        return service.create(UUID.fromString(jwt.getSubject()), request);
    }
    @DeleteMapping("/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        service.delete(UUID.fromString(jwt.getSubject()), id);
    }
}
