package com.talentra.portal.companies;

import com.talentra.portal.accounts.Account;
import com.talentra.portal.accounts.AccountRepository;
import com.talentra.portal.accounts.AccountRole;
import com.talentra.portal.companies.CompanyDtos.CompanyResponse;
import com.talentra.portal.companies.CompanyDtos.CreateCompanyRequest;
import com.talentra.portal.companies.CompanyDtos.UpdateCompanyProfileRequest;
import java.util.List;
import java.util.UUID;
import java.math.BigDecimal;
import java.time.Instant;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class CompanyService {
    private final CompanyRepository companies;
    private final AccountRepository accounts;
    private final CompanyMembershipRepository memberships;
    private final CompanyReviewRepository reviews;
    public CompanyService(CompanyRepository companies, AccountRepository accounts, CompanyMembershipRepository memberships,
                          CompanyReviewRepository reviews) {
        this.companies = companies;
        this.accounts = accounts;
        this.memberships = memberships;
        this.reviews = reviews;
    }

    @Transactional(readOnly = true)
    public List<CompanyResponse> list() {
        return companies.findAllByOrderByNameAsc().stream().map(CompanyResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public CompanyResponse get(UUID id) {
        return companies.findById(id).map(CompanyResponse::from)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Company not found"));
    }

    @Transactional(readOnly = true)
    public CompanyResponse getBySlug(String slug) {
        return companies.findBySlug(slug).map(CompanyResponse::from)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Company not found"));
    }

    @Transactional
    public CompanyResponse updateProfile(UUID accountId, UUID companyId, UpdateCompanyProfileRequest request) {
        Account account = accounts.findById(accountId).filter(Account::isActive)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account is inactive or missing"));
        Company company = companies.findById(companyId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Company not found"));
        boolean canManage = memberships.findByCompanyIdAndAccountId(companyId, accountId)
            .map(member -> member.getPermission() == CompanyPermission.OWNER || member.getPermission() == CompanyPermission.RECRUITER)
            .orElse(false);
        if (account.getRole() != AccountRole.ADMIN && !canManage) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not manage this company");
        }
        company.updateProfile(request.description(), request.website(), request.industry(), request.headquartersCountry(),
            request.employeeCountRange(), request.foundedYear(), request.cultureSummary(), request.benefits());
        return CompanyResponse.from(company);
    }

    @Transactional
    public CompanyResponse create(UUID accountId, CreateCompanyRequest request) {
        Account account = accounts.findById(accountId).filter(Account::isActive)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account not found"));
        if (account.getRole() != AccountRole.RECRUITER && account.getRole() != AccountRole.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Recruiter access is required");
        }
        String slug = request.slug().trim().toLowerCase();
        if (companies.existsBySlug(slug)) throw new ResponseStatusException(HttpStatus.CONFLICT, "Company slug is already in use");
        Company company = companies.save(new Company(request.name(), slug, request.description(),
            request.website(), request.industry(), request.headquartersCountry(), account));
        memberships.save(new CompanyMembership(company, account, CompanyPermission.OWNER, account));
        return CompanyResponse.from(company);
    }

    @Transactional
    public MembershipResponse addMember(UUID actorId, UUID companyId, AddMemberRequest request) {
        Company company = companies.findById(companyId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Company not found"));
        CompanyMembership actorMembership = memberships.findByCompanyIdAndAccountId(companyId, actorId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Company owner access is required"));
        if (actorMembership.getPermission() != CompanyPermission.OWNER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Company owner access is required");
        }
        Account actor = accounts.findById(actorId).filter(Account::isActive)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account is inactive or missing"));
        Account member = accounts.findByEmail(Account.normalizeEmail(request.email()))
            .filter(Account::isActive)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Active account not found"));
        if (member.getRole() != AccountRole.RECRUITER) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only recruiter accounts can join a company");
        }
        CompanyMembership membership = memberships.findByCompanyIdAndAccountId(companyId, member.getId()).orElse(null);
        if (membership == null) {
            membership = memberships.save(new CompanyMembership(company, member, request.permission(), actor));
        } else {
            membership.setPermission(request.permission());
        }
        return new MembershipResponse(companyId, member.getId(), member.getEmail(), membership.getPermission());
    }

    @Transactional
    public ReviewResponse submitReview(UUID reviewerId, UUID companyId, ReviewRequest request) {
        Company company = companies.findById(companyId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Company not found"));
        Account reviewer = accounts.findById(reviewerId).filter(Account::isActive)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account is inactive or missing"));
        if (request.reviewType() == ReviewType.EMPLOYEE && request.annualSalary() != null
            && (request.salaryCurrency() == null || request.salaryCurrency().length() != 3)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Salary currency must be a three-letter code");
        }
        if (reviews.existsByCompanyIdAndReviewerIdAndReviewType(companyId, reviewerId, request.reviewType())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You have already reviewed this company for this review type");
        }
        CompanyReview review = reviews.save(new CompanyReview(company, reviewer, request.rating(), request.reviewText(),
            request.reviewType(), request.jobTitle(), request.country(),
            request.salaryCurrency() == null ? null : request.salaryCurrency().toUpperCase(), request.annualSalary(), request.interviewProcess()));
        return ReviewResponse.from(review);
    }

    @Transactional(readOnly = true)
    public CompanyIntelligenceResponse intelligence(UUID companyId) {
        Company company = companies.findById(companyId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Company not found"));
        List<ReviewResponse> publicReviews = reviews.findByCompanyIdAndStatusOrderByCreatedAtDesc(companyId, ReviewStatus.PUBLISHED)
            .stream().map(ReviewResponse::from).toList();
        BigDecimal average = publicReviews.isEmpty() ? BigDecimal.ZERO
            : BigDecimal.valueOf(publicReviews.stream().mapToInt(item -> item.rating().intValue()).average().orElse(0))
                .setScale(2, java.math.RoundingMode.HALF_UP);
        long reviewCount = publicReviews.size();
        List<SalarySummary> salarySummaries = reviews.salarySummary(companyId).stream()
            .filter(row -> ((Number) row[4]).longValue() >= 3)
            .map(row -> new SalarySummary((String) row[0], (String) row[1], (String) row[2],
                BigDecimal.valueOf(((Number) row[3]).doubleValue()).setScale(2, java.math.RoundingMode.HALF_UP),
                ((Number) row[4]).longValue()))
            .toList();
        return new CompanyIntelligenceResponse(company.getId(), average, reviewCount, publicReviews, salarySummaries);
    }

    @Transactional(readOnly = true)
    public List<ReviewResponse> pendingReviews() {
        return reviews.findByStatusOrderByCreatedAtAsc(ReviewStatus.PENDING).stream().map(ReviewResponse::from).toList();
    }

    @Transactional
    public CompanyResponse setVerified(UUID companyId, boolean verified) {
        Company company = companies.findById(companyId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Company not found"));
        company.setVerified(verified);
        return CompanyResponse.from(company);
    }

    @Transactional
    public ReviewResponse moderateReview(UUID reviewId, ReviewStatus status, String note) {
        if (status == ReviewStatus.PENDING) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Moderation must publish, reject, or hide a review");
        CompanyReview review = reviews.findById(reviewId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Review not found"));
        review.moderate(status, note == null || note.isBlank() ? null : note.trim());
        return ReviewResponse.from(review);
    }

    public record AddMemberRequest(@jakarta.validation.constraints.Email @jakarta.validation.constraints.NotBlank String email,
                                   @jakarta.validation.constraints.NotNull CompanyPermission permission) {}
    public record MembershipResponse(UUID companyId, UUID accountId, String email, CompanyPermission permission) {}
    public record ReviewRequest(@jakarta.validation.constraints.NotNull @jakarta.validation.constraints.Min(1) @jakarta.validation.constraints.Max(5) Short rating,
                                @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max = 12000) String reviewText,
                                @jakarta.validation.constraints.NotNull ReviewType reviewType,
                                @jakarta.validation.constraints.Size(max = 180) String jobTitle,
                                @jakarta.validation.constraints.Size(max = 100) String country,
                                @jakarta.validation.constraints.Pattern(regexp = "[A-Za-z]{3}") String salaryCurrency,
                                @jakarta.validation.constraints.DecimalMin("0.00") BigDecimal annualSalary,
                                @jakarta.validation.constraints.Size(max = 12000) String interviewProcess) {}
    public record ReviewResponse(UUID id, UUID companyId, String companyName, Short rating, String reviewText,
                                 ReviewType reviewType, String jobTitle, String country, String salaryCurrency,
                                 BigDecimal annualSalary, String interviewProcess, ReviewStatus status, Instant createdAt) {
        static ReviewResponse from(CompanyReview review) {
            return new ReviewResponse(review.getId(), review.getCompany().getId(), review.getCompany().getName(),
                review.getRating(), review.getReviewText(), review.getReviewType(), review.getJobTitle(), review.getCountry(),
                review.getSalaryCurrency(), review.getAnnualSalary(), review.getInterviewProcess(), review.getStatus(), review.getCreatedAt());
        }
    }
    public record SalarySummary(String country, String jobTitle, String currency, BigDecimal averageAnnualSalary, long sampleCount) {}
    public record CompanyIntelligenceResponse(UUID companyId, BigDecimal averageRating, long reviewCount,
                                              List<ReviewResponse> reviews, List<SalarySummary> salarySummaries) {}
}
