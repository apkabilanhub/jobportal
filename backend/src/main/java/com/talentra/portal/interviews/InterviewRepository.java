package com.talentra.portal.interviews;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.time.Instant;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface InterviewRepository extends JpaRepository<ScheduledInterview, UUID> {
    List<ScheduledInterview> findByApplicationCandidateIdOrderByStartsAtAsc(UUID candidateId);
    List<ScheduledInterview> findByOrganizerIdOrderByStartsAtAsc(UUID organizerId);
    Optional<ScheduledInterview> findByIdAndApplicationCandidateId(UUID id, UUID candidateId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select interview from ScheduledInterview interview where interview.status = com.talentra.portal.interviews.InterviewStatus.SCHEDULED and interview.reminderSentAt is null and interview.startsAt >= :from and interview.startsAt < :to")
    List<ScheduledInterview> findDueReminders(@Param("from") Instant from, @Param("to") Instant to);
}
