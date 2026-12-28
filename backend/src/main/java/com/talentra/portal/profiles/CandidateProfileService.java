package com.talentra.portal.profiles;

import com.talentra.portal.accounts.Account;
import com.talentra.portal.accounts.AccountRepository;
import com.talentra.portal.accounts.AccountRole;
import com.talentra.portal.profiles.ProfileDtos.ProfileResponse;
import com.talentra.portal.profiles.ProfileDtos.PublicCandidateResponse;
import com.talentra.portal.profiles.ProfileDtos.UpdateProfileDetailsRequest;
import com.talentra.portal.profiles.ProfileDtos.UpdateProfileRequest;
import java.time.LocalDate;
import java.math.BigDecimal;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class CandidateProfileService {
    private final CandidateProfileRepository profiles;
    private final AccountRepository accounts;
    public CandidateProfileService(CandidateProfileRepository profiles, AccountRepository accounts) {
        this.profiles = profiles;
        this.accounts = accounts;
    }

    @Transactional(readOnly = true)
    public ProfileResponse get(UUID accountId) {
        Account account = candidateAccount(accountId);
        return profiles.findByAccountId(accountId).map(ProfileResponse::from).orElseGet(() -> ProfileResponse.empty(account.getId()));
    }

    @Transactional
    public ProfileResponse update(UUID accountId, UpdateProfileRequest request) {
        Account account = candidateAccount(accountId);
        if (request.desiredSalaryMin() != null && request.desiredSalaryMax() != null
            && request.desiredSalaryMin().compareTo(request.desiredSalaryMax()) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Minimum desired salary must not exceed maximum desired salary");
        }
        Set<String> skills = request.skills() == null ? Set.of() : request.skills().stream()
            .map(String::trim).filter(value -> !value.isBlank()).collect(java.util.stream.Collectors.toSet());
        String currency = request.desiredCurrency() == null ? null : request.desiredCurrency().toUpperCase(Locale.ROOT);
        CandidateProfile profile = profiles.findByAccountId(accountId).orElseGet(() -> new CandidateProfile(account));
        profile.update(request.headline(), request.summary(), request.city(), request.country(), request.experienceYears(),
            request.remotePreferred(), currency, request.desiredSalaryMin(), request.desiredSalaryMax(), skills);
        profile.updatePortfolio(request.portfolioUrl(), request.profilePublic());
        return ProfileResponse.from(profiles.save(profile));
    }

    @Transactional
    public ProfileResponse updateDetails(UUID accountId, UpdateProfileDetailsRequest request) {
        Account account = candidateAccount(accountId);
        request.educations().forEach(value -> validateDates(value.startDate(), value.endDate(), value.currentStudy(), "Education"));
        request.experiences().forEach(value -> validateDates(value.startDate(), value.endDate(), value.currentRole(), "Experience"));
        request.certifications().forEach(value -> validateOrderedDates(value.issuedAt(), value.expiresAt(), "Certification"));
        request.projects().forEach(value -> validateOrderedDates(value.startDate(), value.endDate(), "Project"));

        CandidateProfile profile = profiles.findByAccountId(accountId).orElseGet(() -> new CandidateProfile(account));
        profile.replaceEducation(request.educations().stream().map(value -> new CandidateEducation(
            value.institution(), value.degree(), value.fieldOfStudy(), value.city(), value.country(), value.startDate(),
            value.endDate(), value.currentStudy(), value.description())).toList());
        profile.replaceExperience(request.experiences().stream().map(value -> new CandidateExperience(
            value.employerName(), value.jobTitle(), value.location(), value.description(), value.startDate(), value.endDate(),
            value.currentRole())).toList());
        profile.replaceCertifications(request.certifications().stream().map(value -> new CandidateCertification(
            value.name(), value.issuer(), value.credentialId(), clean(value.credentialUrl()), value.issuedAt(), value.expiresAt())).toList());
        profile.replaceProjects(request.projects().stream().map(value -> new CandidateProject(
            value.name(), value.description(), clean(value.projectUrl()), value.startDate(), value.endDate(), normalizeSkills(value.skills()))).toList());
        return ProfileResponse.from(profiles.save(profile));
    }

    @Transactional(readOnly = true)
    public Page<PublicCandidateResponse> searchCandidates(UUID viewerId, String city, String country,
                                                           Short minimumExperience, Short maximumExperience,
                                                           String skill, Pageable pageable) {
        requireRecruiter(viewerId);
        if (minimumExperience != null && maximumExperience != null && minimumExperience > maximumExperience) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Minimum experience must not exceed maximum experience");
        }
        return profiles.searchPublicProfiles(clean(city), clean(country), minimumExperience, maximumExperience,
            clean(skill), pageable).map(PublicCandidateResponse::from);
    }

    @Transactional(readOnly = true)
    public PublicCandidateResponse getPublicCandidate(UUID viewerId, UUID candidateId) {
        requireRecruiter(viewerId);
        CandidateProfile profile = profiles.findByAccountIdAndProfilePublicTrue(candidateId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Public candidate profile was not found"));
        return PublicCandidateResponse.from(profile);
    }

    @Transactional(readOnly = true)
    public CandidateProfile recommendationData(UUID accountId) {
        candidateAccount(accountId);
        return profiles.findByAccountId(accountId).orElse(null);
    }

    private Account candidateAccount(UUID id) {
        Account account = accounts.findById(id).filter(Account::isActive)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account is inactive or missing"));
        if (account.getRole() != AccountRole.CANDIDATE) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Candidate access is required");
        }
        return account;
    }

    private void requireRecruiter(UUID id) {
        Account account = accounts.findById(id).filter(Account::isActive)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account is inactive or missing"));
        if (account.getRole() != AccountRole.RECRUITER && account.getRole() != AccountRole.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Recruiter access is required");
        }
    }

    private static Set<String> normalizeSkills(Set<String> values) {
        if (values == null) return Set.of();
        return values.stream().map(String::trim).filter(value -> !value.isBlank())
            .collect(Collectors.toCollection(java.util.TreeSet::new));
    }

    private static String clean(String value) { return value == null || value.isBlank() ? null : value.trim(); }

    private static void validateDates(LocalDate start, LocalDate end, boolean current, String label) {
        if (start != null && end != null && end.isBefore(start)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + " end date must not be before its start date");
        }
        if (current && end != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + " marked current cannot have an end date");
        }
    }

    private static void validateOrderedDates(LocalDate start, LocalDate end, String label) {
        if (start != null && end != null && end.isBefore(start)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + " end date must not be before its start date");
        }
    }
}
