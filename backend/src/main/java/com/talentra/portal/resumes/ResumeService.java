package com.talentra.portal.resumes;

import com.talentra.portal.accounts.Account;
import com.talentra.portal.accounts.AccountRepository;
import com.talentra.portal.accounts.AccountRole;
import com.talentra.portal.applications.ApplicationRepository;
import com.talentra.portal.companies.CompanyMembershipRepository;
import com.talentra.portal.companies.CompanyPermission;
import java.io.IOException;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import java.io.ByteArrayInputStream;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.xwpf.extractor.XWPFWordExtractor;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ResumeService {
    private static final long MAX_BYTES = 10L * 1024L * 1024L;
    private final ResumeRepository resumes;
    private final AccountRepository accounts;
    private final ApplicationRepository applications;
    private final CompanyMembershipRepository memberships;
    private final DocumentStorage storage;
    public ResumeService(ResumeRepository resumes, AccountRepository accounts, ApplicationRepository applications,
                         CompanyMembershipRepository memberships, DocumentStorage storage) {
        this.resumes = resumes; this.accounts = accounts; this.applications = applications;
        this.memberships = memberships; this.storage = storage;
    }

    @Transactional(readOnly = true)
    public List<ResumeMetadata> list(UUID accountId) {
        candidate(accountId);
        return resumes.findByAccountIdAndDeletedAtIsNullOrderByCreatedAtDesc(accountId).stream().map(ResumeMetadata::from).toList();
    }

    @Transactional
    public ResumeMetadata upload(UUID accountId, MultipartFile file) {
        Account account = candidate(accountId);
        if (file == null || file.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a PDF or DOCX resume file");
        if (file.getSize() > MAX_BYTES) throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "Resume files must be 10 MB or smaller");
        String original = file.getOriginalFilename() == null ? "resume" : Path.of(file.getOriginalFilename()).getFileName().toString();
        String lower = original.toLowerCase(java.util.Locale.ROOT);
        boolean pdf = lower.endsWith(".pdf");
        boolean docx = lower.endsWith(".docx");
        if (!pdf && !docx) throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Only PDF and DOCX resume files are supported");
        byte[] bytes;
        try { bytes = file.getBytes(); }
        catch (IOException exception) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The uploaded file could not be read"); }
        if ((pdf && !hasPdfSignature(bytes)) || (docx && !hasZipSignature(bytes))) {
            throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "The file content does not match its extension");
        }
        String extractedText;
        try {
            if (pdf) {
                try (var document = Loader.loadPDF(bytes)) { extractedText = new PDFTextStripper().getText(document); }
            } else {
                try (var document = new XWPFDocument(new ByteArrayInputStream(bytes));
                     var extractor = new XWPFWordExtractor(document)) { extractedText = extractor.getText(); }
            }
        } catch (Exception exception) {
            throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "The resume file could not be parsed");
        }
        extractedText = extractedText == null ? "" : extractedText.strip();
        if (extractedText.length() > 300_000) extractedText = extractedText.substring(0, 300_000);
        String storedKey = UUID.randomUUID().toString() + (pdf ? ".pdf" : ".docx");
        String contentType = pdf ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        storage.store(storedKey, contentType, bytes);
        try {
            ResumeDocument document = resumes.save(new ResumeDocument(account, original, storedKey, contentType, bytes.length,
                sha256(bytes), extractedText));
            return ResumeMetadata.from(document);
        } catch (RuntimeException exception) {
            try { storage.delete(storedKey); } catch (RuntimeException ignored) { }
            throw exception;
        }
    }

    @Transactional(readOnly = true)
    public StoredResume download(UUID requesterId, UUID resumeId) {
        Account requester = accounts.findById(requesterId).filter(Account::isActive)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account is inactive or missing"));
        ResumeDocument resume = resumes.findByIdAndDeletedAtIsNull(resumeId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resume not found"));
        boolean owner = resume.getAccount().getId().equals(requesterId);
        boolean assignedRecruiter = requester.getRole() == AccountRole.RECRUITER
            && (applications.existsByCandidateIdAndJobRecruiterId(resume.getAccount().getId(), requesterId)
                || memberships.findByAccountId(requesterId).stream()
                    .filter(member -> member.getPermission() == CompanyPermission.OWNER || member.getPermission() == CompanyPermission.RECRUITER)
                    .anyMatch(member -> applications.existsByCandidateIdAndJobCompanyId(resume.getAccount().getId(), member.getCompanyId())));
        if (!owner && !assignedRecruiter && requester.getRole() != AccountRole.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not have access to this resume");
        }
        return new StoredResume(resume, storage.load(resume.getStoredKey()));
    }

    @Transactional(readOnly = true)
    public ParsedResume parsed(UUID requesterId, UUID resumeId) {
        candidate(requesterId);
        ResumeDocument resume = resumes.findByIdAndDeletedAtIsNull(resumeId)
            .filter(item -> item.getAccount().getId().equals(requesterId))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resume not found"));
        return new ParsedResume(resume.getId(), resume.getDisplayName(), resume.getExtractedText());
    }

    @Transactional
    public void delete(UUID accountId, UUID resumeId) {
        candidate(accountId);
        ResumeDocument resume = resumes.findByIdAndDeletedAtIsNull(resumeId)
            .filter(item -> item.getAccount().getId().equals(accountId))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resume not found"));
        storage.delete(resume.getStoredKey());
        resume.delete();
    }

    @Transactional
    public void deleteAllForAccount(UUID accountId) {
        for (ResumeDocument resume : resumes.findByAccountId(accountId)) {
            storage.delete(resume.getStoredKey());
            resumes.delete(resume);
        }
    }

    private Account candidate(UUID accountId) {
        Account account = accounts.findById(accountId).filter(Account::isActive)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account is inactive or missing"));
        if (account.getRole() != AccountRole.CANDIDATE) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Candidate access is required");
        return account;
    }

    private static boolean hasPdfSignature(byte[] bytes) {
        return bytes.length >= 5 && bytes[0] == '%' && bytes[1] == 'P' && bytes[2] == 'D' && bytes[3] == 'F' && bytes[4] == '-';
    }
    private static boolean hasZipSignature(byte[] bytes) {
        return bytes.length >= 4 && bytes[0] == 'P' && bytes[1] == 'K' && bytes[2] == 3 && bytes[3] == 4;
    }
    private static String sha256(byte[] bytes) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes)); }
        catch (Exception exception) { throw new IllegalStateException("SHA-256 is unavailable", exception); }
    }

    public record ResumeMetadata(UUID id, String displayName, String contentType, long fileSize, String sha256, java.time.Instant createdAt) {
        static ResumeMetadata from(ResumeDocument document) {
            return new ResumeMetadata(document.getId(), document.getDisplayName(), document.getContentType(),
                document.getFileSize(), document.getSha256(), document.getCreatedAt());
        }
    }
    public record StoredResume(ResumeDocument document, byte[] bytes) {}
    public record ParsedResume(UUID id, String displayName, String extractedText) {}
}
