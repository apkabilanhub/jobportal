package com.talentra.portal.companies;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CompanyMembershipRepository extends JpaRepository<CompanyMembership, CompanyMembership.Key> {
    Optional<CompanyMembership> findByCompanyIdAndAccountId(UUID companyId, UUID accountId);
    List<CompanyMembership> findByCompanyId(UUID companyId);
    List<CompanyMembership> findByAccountId(UUID accountId);
    void deleteByAccountId(UUID accountId);
}
