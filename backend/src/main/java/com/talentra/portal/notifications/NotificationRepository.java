package com.talentra.portal.notifications;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NotificationRepository extends JpaRepository<UserNotification, UUID> {
    List<UserNotification> findTop100ByAccountIdOrderByCreatedAtDesc(UUID accountId);
    Optional<UserNotification> findByIdAndAccountId(UUID id, UUID accountId);
    void deleteAllByAccountId(UUID accountId);
}
