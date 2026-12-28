package com.talentra.portal.accounts;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
public class AdminBootstrap {
    @Bean
    ApplicationRunner provisionAdministrator(AccountRepository accounts, PasswordEncoder passwords,
            @Value("\u0024{APP_ADMIN_EMAIL:}") String email, @Value("\u0024{APP_ADMIN_PASSWORD:}") String password) {
        return arguments -> {
            if (email.isBlank() && password.isBlank()) return;
            if (email.isBlank() || password.length() < 16) {
                throw new IllegalStateException("Set APP_ADMIN_EMAIL and an APP_ADMIN_PASSWORD of at least 16 characters together");
            }
            String normalized = Account.normalizeEmail(email);
            Account account = accounts.findByEmail(normalized).orElse(null);
            if (account == null) {
                accounts.save(new Account(normalized, passwords.encode(password), "Platform Administrator", AccountRole.ADMIN));
            } else if (account.getRole() != AccountRole.ADMIN) {
                throw new IllegalStateException("APP_ADMIN_EMAIL is already used by a non-administrator account");
            }
        };
    }
}
