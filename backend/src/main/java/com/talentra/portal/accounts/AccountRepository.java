package com.talentra.portal.accounts;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AccountRepository extends JpaRepository<Account, UUID> {
    Optional<Account> findByEmail(String email);
    boolean existsByEmail(String email);
    List<Account> findTop500ByOrderByCreatedAtDesc();
    long countByRole(AccountRole role);
    long countByActiveTrue();
}
