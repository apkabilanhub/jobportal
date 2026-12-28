package com.talentra.portal.applications;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ApplicationMessageRepository extends JpaRepository<ApplicationMessage, UUID> {
    List<ApplicationMessage> findByApplicationIdOrderByCreatedAtAscIdAsc(UUID applicationId);
}
