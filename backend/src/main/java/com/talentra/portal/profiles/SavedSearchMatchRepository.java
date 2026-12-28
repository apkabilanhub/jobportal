package com.talentra.portal.profiles;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SavedSearchMatchRepository extends JpaRepository<SavedSearchMatch, SavedSearchMatch.Key> {
    boolean existsBySavedSearchIdAndJobId(UUID savedSearchId, UUID jobId);
    void deleteBySavedSearchId(UUID savedSearchId);
    void deleteBySavedSearchAccountId(UUID accountId);
}
