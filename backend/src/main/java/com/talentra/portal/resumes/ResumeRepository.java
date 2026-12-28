package com.talentra.portal.resumes;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ResumeRepository extends JpaRepository<ResumeDocument, UUID> {
    List<ResumeDocument> findByAccountIdAndDeletedAtIsNullOrderByCreatedAtDesc(UUID accountId);
    Optional<ResumeDocument> findByIdAndDeletedAtIsNull(UUID id);
    List<ResumeDocument> findByAccountId(UUID accountId);
}
