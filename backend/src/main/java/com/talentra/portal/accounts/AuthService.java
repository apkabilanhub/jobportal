package com.talentra.portal.accounts;

import com.talentra.portal.accounts.AuthDtos.AuthResponse;
import com.talentra.portal.accounts.AuthDtos.LoginRequest;
import com.talentra.portal.accounts.AuthDtos.RefreshRequest;
import com.talentra.portal.accounts.AuthDtos.RegisterRequest;
import com.talentra.portal.accounts.AuthDtos.UserSummary;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthService {
    private static final SecureRandom RANDOM = new SecureRandom();
    private final AccountRepository accounts;
    private final RefreshSessionRepository sessions;
    private final PasswordEncoder passwords;
    private final JwtEncoder jwtEncoder;
    private final AccountLifecycleService lifecycle;
    private final long accessMinutes;
    private final long refreshDays;

    public AuthService(AccountRepository accounts, RefreshSessionRepository sessions, PasswordEncoder passwords,
                       JwtEncoder jwtEncoder, AccountLifecycleService lifecycle,
                       @Value("${app.jwt.access-token-minutes:15}") long accessMinutes,
                       @Value("${app.jwt.refresh-token-days:30}") long refreshDays) {
        this.accounts = accounts;
        this.sessions = sessions;
        this.passwords = passwords;
        this.jwtEncoder = jwtEncoder;
        this.lifecycle = lifecycle;
        this.accessMinutes = accessMinutes;
        this.refreshDays = refreshDays;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String email = Account.normalizeEmail(request.email());
        if (accounts.existsByEmail(email)) throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists");
        AccountRole role = request.role() == null ? AccountRole.CANDIDATE : request.role();
        if (role == AccountRole.ADMIN) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Administrator accounts are provisioned by an operator");
        Account account = accounts.save(new Account(email, passwords.encode(request.password()), request.fullName(), role));
        lifecycle.sendVerification(account);
        return issue(account);
    }

    @Transactional
    public AuthResponse login(LoginRequest request) {
        Account account = accounts.findByEmail(Account.normalizeEmail(request.email()))
            .filter(Account::isActive)
            .filter(found -> !lifecycle.requiresVerifiedEmail() || found.getEmailVerifiedAt() != null)
            .filter(found -> passwords.matches(request.password(), found.getPasswordHash()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Email or password is incorrect"));
        return issue(account);
    }

    @Transactional
    public AuthResponse refresh(RefreshRequest request) {
        RefreshSession session = sessions.findForUpdateByTokenHash(hash(request.refreshToken()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Refresh token is invalid or expired"));
        if (session.getRevokedAt() != null || !session.getExpiresAt().isAfter(Instant.now()) || !session.getAccount().isActive()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Refresh token is invalid or expired");
        }
        session.revoke();
        return issue(session.getAccount());
    }

    @Transactional
    public void logout(java.util.UUID accountId, String rawToken) {
        sessions.findForUpdateByTokenHash(hash(rawToken)).ifPresent(session -> {
            if (!session.getAccount().getId().equals(accountId)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Refresh token belongs to a different account");
            }
            session.revoke();
        });
    }

    private AuthResponse issue(Account account) {
        Instant now = Instant.now();
        Instant expiresAt = now.plus(accessMinutes, ChronoUnit.MINUTES);
        JwtClaimsSet claims = JwtClaimsSet.builder()
            .issuer("talentra-api")
            .issuedAt(now)
            .expiresAt(expiresAt)
            .subject(account.getId().toString())
            .claim("email", account.getEmail())
            .claim("roles", List.of("ROLE_" + account.getRole().name()))
            .build();
        String accessToken = jwtEncoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
        byte[] bytes = new byte[48];
        RANDOM.nextBytes(bytes);
        String refreshToken = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        sessions.save(new RefreshSession(account, hash(refreshToken), now.plus(refreshDays, ChronoUnit.DAYS)));
        return new AuthResponse(accessToken, refreshToken, "Bearer", expiresAt, UserSummary.from(account));
    }

    private static String hash(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
            return java.util.HexFormat.of().formatHex(digest);
        } catch (Exception exception) {
            throw new IllegalStateException("SHA-256 is unavailable", exception);
        }
    }
}
