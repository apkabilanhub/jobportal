package com.talentra.portal.accounts;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

public interface AccountActionTokenRepository extends JpaRepository<AccountActionToken, UUID> {
    void deleteByAccountId(UUID accountId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from AccountActionToken t join fetch t.account where t.tokenHash = :hash")
    Optional<AccountActionToken> findForUpdate(@Param("hash") String hash);
}
