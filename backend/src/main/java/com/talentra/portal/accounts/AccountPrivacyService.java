package com.talentra.portal.accounts;

import com.talentra.portal.applications.ApplicationDtos.ApplicationResponse;
import com.talentra.portal.applications.ApplicationRepository;
import com.talentra.portal.profiles.CandidateProfileRepository;
import com.talentra.portal.profiles.ProfileDtos.ProfileResponse;
import com.talentra.portal.profiles.CandidateProfileService;
import com.talentra.portal.companies.CompanyMembershipRepository;
import com.talentra.portal.companies.CompanyReviewRepository;
import com.talentra.portal.admin.ContentReportRepository;
import com.talentra.portal.notifications.NotificationPreferenceRepository;
import com.talentra.portal.notifications.NotificationRepository;
import com.talentra.portal.notifications.NotificationService;
import com.talentra.portal.profiles.SavedSearchRepository;
import com.talentra.portal.profiles.SavedSearchMatchRepository;
import com.talentra.portal.resumes.ResumeService;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AccountPrivacyService {
    private final AccountRepository accounts;
    private final RefreshSessionRepository sessions;
    private final CandidateProfileService profiles;
    private final CandidateProfileRepository profileRepository;
    private final ApplicationRepository applications;
    private final CompanyMembershipRepository memberships;
    private final CompanyReviewRepository reviews;
    private final NotificationRepository notifications;
    private final NotificationPreferenceRepository preferences;
    private final PasswordEncoder passwords;
    private final ResumeService resumeService;
    private final AccountActionTokenRepository actionTokens;
    private final ConsentRecordRepository consentRecords;
    private final SavedSearchRepository savedSearches;
    private final SavedSearchMatchRepository savedSearchMatches;
    private final ContentReportRepository contentReports;
    private final ConsentService consentService;
    private final NotificationService notificationService;
    private static final SecureRandom RANDOM = new SecureRandom();

    public AccountPrivacyService(AccountRepository accounts, RefreshSessionRepository sessions, CandidateProfileService profiles,
            CandidateProfileRepository profileRepository, ApplicationRepository applications, CompanyMembershipRepository memberships,
            CompanyReviewRepository reviews, NotificationRepository notifications, NotificationPreferenceRepository preferences,
            PasswordEncoder passwords, ResumeService resumeService, AccountActionTokenRepository actionTokens,
            ConsentRecordRepository consentRecords, SavedSearchRepository savedSearches,
            SavedSearchMatchRepository savedSearchMatches, ContentReportRepository contentReports,
            ConsentService consentService, NotificationService notificationService) {
        this.accounts = accounts; this.sessions = sessions; this.profiles = profiles; this.profileRepository = profileRepository;
        this.applications = applications; this.memberships = memberships; this.reviews = reviews; this.notifications = notifications;
        this.preferences = preferences; this.passwords = passwords; this.resumeService = resumeService;
        this.actionTokens = actionTokens; this.consentRecords = consentRecords; this.savedSearches = savedSearches;
        this.savedSearchMatches = savedSearchMatches; this.contentReports = contentReports; this.consentService = consentService;
        this.notificationService = notificationService;
    }

    @Transactional(readOnly = true)
    public AccountDataExport export(UUID accountId) {
        Account account = active(accountId);
        ProfileResponse profile = account.getRole() == AccountRole.CANDIDATE ? profiles.get(accountId) : null;
        List<ApplicationResponse> applicationData = applications.findByCandidateIdOrderByAppliedAtDesc(accountId).stream()
            .map(ApplicationResponse::from).toList();
        List<ResumeService.ResumeMetadata> resumeData = account.getRole() == AccountRole.CANDIDATE ? resumeService.list(accountId) : List.of();
        List<com.talentra.portal.profiles.SavedSearchService.SavedSearchResponse> searchData = account.getRole() == AccountRole.CANDIDATE
            ? savedSearches.findByAccountIdOrderByCreatedAtDesc(accountId).stream().map(search ->
                new com.talentra.portal.profiles.SavedSearchService.SavedSearchResponse(search.getId(), search.getName(), search.getQueryText(),
                    search.getCountry(), search.getCity(), search.getEmploymentType(), search.getWorkMode(), search.getSalaryMin(),
                    search.getSalaryMax(), search.getCurrency(), search.isNotifyEmail(), search.getCreatedAt())).toList() : List.of();
        return new AccountDataExport(AuthDtos.UserSummary.from(account), profile, applicationData, resumeData, searchData,
            consentService.list(accountId), notificationService.getPreferences(accountId));
    }

    @Transactional
    public void delete(UUID accountId) {
        Account account = active(accountId);
        applications.findByCandidateIdOrderByAppliedAtDesc(accountId).forEach(application -> application.eraseCandidateData());
        profileRepository.deleteById(accountId);
        resumeService.deleteAllForAccount(accountId);
        memberships.deleteByAccountId(accountId);
        reviews.deleteByReviewerId(accountId);
        notifications.deleteAllByAccountId(accountId);
        savedSearchMatches.deleteBySavedSearchAccountId(accountId);
        savedSearches.deleteAll(savedSearches.findByAccountIdOrderByCreatedAtDesc(accountId));
        actionTokens.deleteByAccountId(accountId);
        consentRecords.deleteByAccountId(accountId);
        contentReports.deleteByReporterId(accountId);
        preferences.deleteById(accountId);
        sessions.revokeActiveByAccountId(accountId, java.time.Instant.now());
        byte[] secret = new byte[32]; RANDOM.nextBytes(secret);
        account.anonymize("deleted-" + UUID.randomUUID() + "@account.invalid", passwords.encode(Base64.getEncoder().encodeToString(secret)));
    }

    private Account active(UUID id) {
        return accounts.findById(id).filter(Account::isActive)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account is inactive or missing"));
    }

    public record AccountDataExport(AuthDtos.UserSummary account, ProfileResponse candidateProfile, List<ApplicationResponse> applications,
                                    List<ResumeService.ResumeMetadata> resumes,
                                    List<com.talentra.portal.profiles.SavedSearchService.SavedSearchResponse> savedSearches,
                                    List<ConsentService.ConsentResponse> consents,
                                    NotificationService.PreferenceResponse notificationPreferences) {}
}
