package com.talentra.portal.accounts;

import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/accounts/me")
public class AccountPrivacyController {
    private final AccountPrivacyService service;
    private final ConsentService consents;
    public AccountPrivacyController(AccountPrivacyService service, ConsentService consents) { this.service = service; this.consents = consents; }
    @GetMapping("/export")
    public AccountPrivacyService.AccountDataExport export(@AuthenticationPrincipal Jwt jwt) {
        return service.export(UUID.fromString(jwt.getSubject()));
    }
    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt jwt) { service.delete(UUID.fromString(jwt.getSubject())); }
    @GetMapping("/consents")
    public java.util.List<ConsentService.ConsentResponse> consents(@AuthenticationPrincipal Jwt jwt) {
        return consents.list(UUID.fromString(jwt.getSubject()));
    }
    @PutMapping("/consents")
    public java.util.List<ConsentService.ConsentResponse> recordConsents(@AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody ConsentService.ConsentRequest request) {
        return consents.record(UUID.fromString(jwt.getSubject()), request);
    }
}
