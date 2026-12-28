package com.talentra.portal.applications;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ApplicationRepository extends JpaRepository<JobApplication, UUID> {
    boolean existsByJobIdAndCandidateId(UUID jobId, UUID candidateId);
    List<JobApplication> findByCandidateIdOrderByAppliedAtDesc(UUID candidateId);
    List<JobApplication> findByJobRecruiterIdOrderByAppliedAtDesc(UUID recruiterId);
    List<JobApplication> findByJobCompanyIdOrderByAppliedAtDesc(UUID companyId);
    List<JobApplication> findAllByOrderByAppliedAtDesc();
    Optional<JobApplication> findByIdAndCandidateId(UUID id, UUID candidateId);
    boolean existsByCandidateIdAndJobRecruiterId(UUID candidateId, UUID recruiterId);
    boolean existsByCandidateIdAndJobCompanyId(UUID candidateId, UUID companyId);
    long countByStatus(ApplicationStatus status);
}
