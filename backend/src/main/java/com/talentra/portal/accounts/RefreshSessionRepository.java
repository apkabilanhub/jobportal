package com.talentra.portal.accounts;

import java.util.Optional;
import java.util.UUID;
import java.time.Instant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.Modifying;

public interface RefreshSessionRepository extends JpaRepository<RefreshSession, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from RefreshSession s join fetch s.account where s.tokenHash = :hash")
    Optional<RefreshSession> findForUpdateByTokenHash(@Param("hash") String hash);
    @Modifying
    @Query("update RefreshSession s set s.revokedAt = :now where s.account.id = :accountId and s.revokedAt is null")
    int revokeActiveByAccountId(@Param("accountId") UUID accountId, @Param("now") Instant now);
}
