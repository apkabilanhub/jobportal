package com.talentra.portal.accounts;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.UUID;

public final class AuthDtos {
    private AuthDtos() {}

    public record RegisterRequest(
        @Email @NotBlank @Size(max = 320) String email,
        @NotBlank @Size(min = 12, max = 128) String password,
        @NotBlank @Size(min = 2, max = 160) String fullName,
        AccountRole role
    ) {}

    public record LoginRequest(@Email @NotBlank String email, @NotBlank String password) {}
    public record RefreshRequest(@NotBlank String refreshToken) {}
    public record LogoutRequest(@NotBlank String refreshToken) {}
    public record EmailRequest(@Email @NotBlank String email) {}
    public record TokenRequest(@NotBlank String token) {}
    public record PasswordResetRequest(@NotBlank String token, @NotBlank @Size(min = 12, max = 128) String password) {}
    public record UserSummary(UUID id, String email, String fullName, AccountRole role, boolean active) {
        public static UserSummary from(Account account) {
            return new UserSummary(account.getId(), account.getEmail(), account.getFullName(), account.getRole(), account.isActive());
        }
    }
    public record AuthResponse(String accessToken, String refreshToken, String tokenType, Instant expiresAt, UserSummary user) {}
}
