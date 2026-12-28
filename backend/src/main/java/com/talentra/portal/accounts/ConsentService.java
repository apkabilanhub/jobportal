package com.talentra.portal.accounts;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ConsentService {
    private final AccountRepository accounts;
    private final ConsentRecordRepository records;
    public ConsentService(AccountRepository accounts, ConsentRecordRepository records) { this.accounts = accounts; this.records = records; }

    @Transactional(readOnly = true)
    public List<ConsentResponse> list(UUID accountId) {
        active(accountId);
        return records.findByAccountIdOrderByRecordedAtDesc(accountId).stream().map(ConsentResponse::from).toList();
    }

    @Transactional
    public List<ConsentResponse> record(UUID accountId, ConsentRequest request) {
        Account account = active(accountId);
        for (ConsentInput item : request.consents()) {
            if ((item.consentType().equals("TERMS_OF_SERVICE") || item.consentType().equals("PRIVACY_POLICY")) && !item.accepted()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, item.consentType() + " consent cannot be withdrawn while the account is active");
            }
            records.save(new ConsentRecord(account, item.consentType(), item.version(), item.accepted()));
        }
        return records.findByAccountIdOrderByRecordedAtDesc(accountId).stream().map(ConsentResponse::from).toList();
    }

    private Account active(UUID id) {
        return accounts.findById(id).filter(Account::isActive)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account is inactive or missing"));
    }

    public record ConsentInput(@NotBlank @Pattern(regexp = "[A-Z_]{2,40}") String consentType,
                               @NotBlank @Size(max = 40) String version, @NotNull Boolean accepted) {}
    public record ConsentRequest(@NotEmpty @Size(max = 20) List<@Valid ConsentInput> consents) {}
    public record ConsentResponse(UUID id, String consentType, String version, boolean accepted, Instant recordedAt) {
        static ConsentResponse from(ConsentRecord record) {
            return new ConsentResponse(record.getId(), record.getConsentType(), record.getVersion(), record.isAccepted(), record.getRecordedAt());
        }
    }
}
