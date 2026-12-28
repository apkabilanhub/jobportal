package com.talentra.portal.profiles;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SavedSearchRepository extends JpaRepository<SavedSearch, UUID> {
    List<SavedSearch> findByAccountIdOrderByCreatedAtDesc(UUID accountId);
    boolean existsByAccountIdAndNameIgnoreCase(UUID accountId, String name);
}
