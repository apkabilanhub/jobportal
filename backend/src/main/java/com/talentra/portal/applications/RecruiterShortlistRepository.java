package com.talentra.portal.applications;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RecruiterShortlistRepository extends JpaRepository<RecruiterShortlist, UUID> {
    List<RecruiterShortlist> findByRecruiterIdOrderByCreatedAtDesc(UUID recruiterId);
    Optional<RecruiterShortlist> findByRecruiterIdAndApplicationId(UUID recruiterId, UUID applicationId);
}
