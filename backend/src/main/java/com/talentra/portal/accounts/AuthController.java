package com.talentra.portal.accounts;

import com.talentra.portal.accounts.AuthDtos.AuthResponse;
import com.talentra.portal.accounts.AuthDtos.LoginRequest;
import com.talentra.portal.accounts.AuthDtos.LogoutRequest;
import com.talentra.portal.accounts.AuthDtos.RefreshRequest;
import com.talentra.portal.accounts.AuthDtos.RegisterRequest;
import com.talentra.portal.accounts.AuthDtos.EmailRequest;
import com.talentra.portal.accounts.AuthDtos.TokenRequest;
import com.talentra.portal.accounts.AuthDtos.PasswordResetRequest;
import jakarta.validation.Valid;
import java.util.Map;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {
    private final AuthService auth;
    private final AccountLifecycleService lifecycle;
    public AuthController(AuthService auth, AccountLifecycleService lifecycle) { this.auth = auth; this.lifecycle = lifecycle; }

    @PostMapping("/register")
    public AuthResponse register(@Valid @RequestBody RegisterRequest request) { return auth.register(request); }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request) { return auth.login(request); }

    @PostMapping("/refresh")
    public AuthResponse refresh(@Valid @RequestBody RefreshRequest request) { return auth.refresh(request); }

    @PostMapping("/logout")
    public Map<String, String> logout(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody LogoutRequest request) {
        auth.logout(UUID.fromString(jwt.getSubject()), request.refreshToken());
        return Map.of("message", "Signed out");
    }

    @PostMapping("/email-verification/request")
    public AccountLifecycleService.ActionRequestResponse requestVerification(@Valid @RequestBody EmailRequest request) {
        return lifecycle.requestVerification(request.email());
    }

    @PostMapping("/email-verification/confirm")
    public Map<String, String> confirmEmail(@Valid @RequestBody TokenRequest request) {
        lifecycle.confirmEmail(request.token());
        return Map.of("message", "Email verified");
    }

    @PostMapping("/password-reset/request")
    public AccountLifecycleService.ActionRequestResponse requestPasswordReset(@Valid @RequestBody EmailRequest request) {
        return lifecycle.requestPasswordReset(request.email());
    }

    @PostMapping("/password-reset/complete")
    public Map<String, String> resetPassword(@Valid @RequestBody PasswordResetRequest request) {
        lifecycle.resetPassword(request.token(), request.password());
        return Map.of("message", "Password reset successfully");
    }
}
