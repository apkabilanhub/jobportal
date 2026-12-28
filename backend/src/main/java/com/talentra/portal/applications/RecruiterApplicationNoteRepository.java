package com.talentra.portal.applications;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RecruiterApplicationNoteRepository extends JpaRepository<RecruiterApplicationNote, UUID> {
    List<RecruiterApplicationNote> findByApplication_IdOrderByCreatedAtAsc(UUID applicationId);
}
