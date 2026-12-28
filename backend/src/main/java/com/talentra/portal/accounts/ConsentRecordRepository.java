package com.talentra.portal.accounts;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ConsentRecordRepository extends JpaRepository<ConsentRecord, UUID> {
    List<ConsentRecord> findByAccountIdOrderByRecordedAtDesc(UUID accountId);
    void deleteByAccountId(UUID accountId);
}
