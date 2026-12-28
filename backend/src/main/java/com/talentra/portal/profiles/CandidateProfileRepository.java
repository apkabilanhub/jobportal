package com.talentra.portal.profiles;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CandidateProfileRepository extends JpaRepository<CandidateProfile, UUID> {
    Optional<CandidateProfile> findByAccountId(UUID accountId);
    Optional<CandidateProfile> findByAccountIdAndProfilePublicTrue(UUID accountId);

    @Query("""
        select p from CandidateProfile p
        where p.profilePublic = true
          and (:city is null or lower(p.city) = lower(:city))
          and (:country is null or lower(p.country) = lower(:country))
          and (:minimumExperience is null or p.experienceYears >= :minimumExperience)
          and (:maximumExperience is null or p.experienceYears <= :maximumExperience)
          and (:skill is null or exists (
              select candidateSkill from CandidateProfile candidate
              join candidate.skills candidateSkill
              where candidate.accountId = p.accountId and lower(candidateSkill) = lower(:skill)
          ))
        """)
    Page<CandidateProfile> searchPublicProfiles(@Param("city") String city, @Param("country") String country,
                                                @Param("minimumExperience") Short minimumExperience,
                                                @Param("maximumExperience") Short maximumExperience,
                                                @Param("skill") String skill, Pageable pageable);
}
