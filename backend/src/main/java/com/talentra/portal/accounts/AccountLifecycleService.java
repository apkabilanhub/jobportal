package com.talentra.portal.accounts;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HexFormat;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AccountLifecycleService {
    private static final SecureRandom RANDOM = new SecureRandom();
    private final AccountRepository accounts;
    private final AccountActionTokenRepository tokens;
    private final RefreshSessionRepository sessions;
    private final PasswordEncoder passwords;
    private final MailDeliveryService mail;
    private final boolean exposeTokens;
    private final boolean requireVerifiedEmail;

    public AccountLifecycleService(AccountRepository accounts, AccountActionTokenRepository tokens,
            RefreshSessionRepository sessions, PasswordEncoder passwords, MailDeliveryService mail,
            @Value("${app.mail.expose-action-tokens:false}") boolean exposeTokens,
            @Value("${app.auth.require-verified-email:false}") boolean requireVerifiedEmail) {
        this.accounts = accounts; this.tokens = tokens; this.sessions = sessions; this.passwords = passwords;
        this.mail = mail; this.exposeTokens = exposeTokens; this.requireVerifiedEmail = requireVerifiedEmail;
    }

    @Transactional
    public void sendVerification(Account account) {
        String token = createToken(account, ActionTokenPurpose.EMAIL_VERIFY, 24);
        if (mail.enabled()) mail.send(account.getEmail(), "Verify your Talentra email",
            "Use this one-time verification token in POST /api/v1/auth/email-verification/confirm:\n\n" + token);
    }

    @Transactional
    public ActionRequestResponse requestVerification(String email) {
        Account account = accounts.findByEmail(Account.normalizeEmail(email)).filter(Account::isActive).orElse(null);
        String token = account == null || account.getEmailVerifiedAt() != null ? null
            : createToken(account, ActionTokenPurpose.EMAIL_VERIFY, 24);
        if (account != null && token != null && mail.enabled()) {
            mail.send(account.getEmail(), "Verify your Talentra email",
                "Use this one-time verification token in POST /api/v1/auth/email-verification/confirm:\n\n" + token);
        }
        return new ActionRequestResponse("If the account exists and needs verification, instructions will be sent.",
            exposeTokens ? token : null);
    }

    @Transactional
    public void confirmEmail(String rawToken) {
        AccountActionToken token = validToken(rawToken, ActionTokenPurpose.EMAIL_VERIFY);
        token.markUsed();
        token.getAccount().markEmailVerified();
    }

    @Transactional
    public ActionRequestResponse requestPasswordReset(String email) {
        Account account = accounts.findByEmail(Account.normalizeEmail(email)).filter(Account::isActive).orElse(null);
        String token = account == null ? null : createToken(account, ActionTokenPurpose.PASSWORD_RESET, 0.5);
        if (account != null && token != null && mail.enabled()) {
            mail.send(account.getEmail(), "Reset your Talentra password",
                "Use this one-time reset token in POST /api/v1/auth/password-reset/complete:\n\n" + token);
        }
        return new ActionRequestResponse("If the account exists, password reset instructions will be sent.",
            exposeTokens ? token : null);
    }

    @Transactional
    public void resetPassword(String rawToken, String newPassword) {
        if (newPassword == null || newPassword.length() < 12 || newPassword.length() > 128) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password must contain between 12 and 128 characters");
        }
        AccountActionToken token = validToken(rawToken, ActionTokenPurpose.PASSWORD_RESET);
        token.markUsed();
        Account account = token.getAccount();
        account.changePasswordHash(passwords.encode(newPassword));
        sessions.revokeActiveByAccountId(account.getId(), Instant.now());
    }

    public boolean requiresVerifiedEmail() { return requireVerifiedEmail; }

    private String createToken(Account account, ActionTokenPurpose purpose, double hours) {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        String raw = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        tokens.save(new AccountActionToken(account, hash(raw), purpose, Instant.now().plusMillis((long) (hours * 3_600_000))));
        return raw;
    }

    private AccountActionToken validToken(String rawToken, ActionTokenPurpose purpose) {
        if (rawToken == null || rawToken.isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Token is invalid or expired");
        AccountActionToken token = tokens.findForUpdate(hash(rawToken))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Token is invalid or expired"));
        if (token.getPurpose() != purpose || token.getUsedAt() != null || !token.getExpiresAt().isAfter(Instant.now())
            || !token.getAccount().isActive()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Token is invalid or expired");
        }
        return token;
    }

    private static String hash(String value) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8))); }
        catch (Exception exception) { throw new IllegalStateException("SHA-256 is unavailable", exception); }
    }

    public record ActionRequestResponse(String message, String developmentToken) {}
}
