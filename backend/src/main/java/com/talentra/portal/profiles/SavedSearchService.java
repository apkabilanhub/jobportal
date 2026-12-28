package com.talentra.portal.profiles;

import com.talentra.portal.accounts.Account;
import com.talentra.portal.accounts.AccountRepository;
import com.talentra.portal.accounts.AccountRole;
import com.talentra.portal.jobs.EmploymentType;
import com.talentra.portal.jobs.WorkMode;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class SavedSearchService {
    private final SavedSearchRepository searches;
    private final SavedSearchMatchRepository matches;
    private final AccountRepository accounts;

    public SavedSearchService(SavedSearchRepository searches, SavedSearchMatchRepository matches, AccountRepository accounts) {
        this.searches = searches;
        this.matches = matches;
        this.accounts = accounts;
    }

    @Transactional(readOnly = true)
    public List<SavedSearchResponse> list(UUID accountId) {
        requireCandidate(accountId);
        return searches.findByAccountIdOrderByCreatedAtDesc(accountId).stream().map(SavedSearchResponse::from).toList();
    }

    @Transactional
    public SavedSearchResponse create(UUID accountId, SavedSearchRequest request) {
        Account account = requireCandidate(accountId);
        String name = request.name().trim();
        if (searches.existsByAccountIdAndNameIgnoreCase(accountId, name)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A saved search with this name already exists");
        }
        if (searches.findByAccountIdOrderByCreatedAtDesc(accountId).size() >= 20) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You can save up to 20 job searches");
        }
        if (request.salaryMin() != null && request.salaryMax() != null && request.salaryMin().compareTo(request.salaryMax()) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Minimum salary must not exceed maximum salary");
        }
        if ((request.salaryMin() != null || request.salaryMax() != null) && request.currency() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A currency is required with a salary filter");
        }
        SavedSearch saved = searches.save(new SavedSearch(account, name, clean(request.queryText()), clean(request.country()),
            clean(request.city()), request.employmentType() == null ? null : request.employmentType().name(),
            request.workMode() == null ? null : request.workMode().name(), request.salaryMin(), request.salaryMax(),
            request.currency() == null ? null : request.currency().toUpperCase(), request.notifyEmail() == null || request.notifyEmail()));
        return SavedSearchResponse.from(saved);
    }

    @Transactional
    public void delete(UUID accountId, UUID searchId) {
        requireCandidate(accountId);
        SavedSearch search = searches.findById(searchId)
            .filter(saved -> saved.getAccount().getId().equals(accountId))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Saved search not found"));
        matches.deleteBySavedSearchId(search.getId());
        searches.delete(search);
    }

    private Account requireCandidate(UUID accountId) {
        Account account = accounts.findById(accountId).filter(Account::isActive)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account is inactive or missing"));
        if (account.getRole() != AccountRole.CANDIDATE) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Candidate access is required");
        return account;
    }

    private static String clean(String value) { return value == null || value.isBlank() ? null : value.trim(); }

    public record SavedSearchRequest(@NotBlank @Size(max = 120) String name,
                                     @Size(max = 180) String queryText,
                                     @Size(max = 100) String country,
                                     @Size(max = 120) String city,
                                     EmploymentType employmentType,
                                     WorkMode workMode,
                                     @DecimalMin("0.00") BigDecimal salaryMin,
                                     @DecimalMin("0.00") BigDecimal salaryMax,
                                     @Pattern(regexp = "[A-Za-z]{3}") String currency,
                                     Boolean notifyEmail) {}
    public record SavedSearchResponse(UUID id, String name, String queryText, String country, String city,
                                      String employmentType, String workMode, BigDecimal salaryMin, BigDecimal salaryMax,
                                      String currency, boolean notifyEmail, Instant createdAt) {
        static SavedSearchResponse from(SavedSearch search) {
            return new SavedSearchResponse(search.getId(), search.getName(), search.getQueryText(), search.getCountry(),
                search.getCity(), search.getEmploymentType(), search.getWorkMode(), search.getSalaryMin(), search.getSalaryMax(),
                search.getCurrency(), search.isNotifyEmail(), search.getCreatedAt());
        }
    }
}
