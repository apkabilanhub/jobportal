package com.talentra.portal.jobs;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import java.util.List;

public interface JobRepository extends JpaRepository<JobPosting, UUID>, JpaSpecificationExecutor<JobPosting> {
    List<JobPosting> findByStatusOrderByCreatedAtDesc(JobStatus status);
    boolean existsByDuplicateKeyAndStatusIn(String duplicateKey, java.util.Collection<JobStatus> statuses);
    boolean existsByDuplicateKeyAndIdNotAndStatusIn(String duplicateKey, UUID excludedId, java.util.Collection<JobStatus> statuses);
    long countByStatus(JobStatus status);
}
