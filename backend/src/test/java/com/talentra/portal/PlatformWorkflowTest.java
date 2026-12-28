package com.talentra.portal;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.mock.web.MockMultipartFile;
import com.talentra.portal.accounts.Account;
import com.talentra.portal.accounts.AccountRepository;
import com.talentra.portal.accounts.AccountRole;
import com.talentra.portal.interviews.InterviewReminderService;
import org.springframework.security.crypto.password.PasswordEncoder;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:talentra;MODE=PostgreSQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE",
    "spring.datasource.username=sa",
    "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=create-drop",
    "spring.flyway.enabled=false",
    "app.jwt.secret=integration-test-secret-key-with-more-than-32-bytes",
    "app.mail.expose-action-tokens=true",
    "app.storage.local-directory=target/test-resume-uploads"
})
@AutoConfigureMockMvc
@Sql("/marketplace-test-tables.sql")
class PlatformWorkflowTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired AccountRepository accounts;
    @Autowired PasswordEncoder passwords;
    @Autowired InterviewReminderService reminders;

    @Test
    void apiHealthDoesNotRequireOptionalSmtp() throws Exception {
        mvc.perform(get("/actuator/health"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("UP"));
    }

    @Test
    void recruiterCreatesRoleAndCandidateAppliesOnce() throws Exception {
        JsonNode recruiter = register("recruiter-" + UUID.randomUUID() + "@example.test", "RECRUITER");
        String recruiterToken = recruiter.path("accessToken").asText();
        String recruiterHeader = "Bearer " + recruiterToken;

        String companyBody = """
            {"name":"Example Systems","slug":"example-%s","description":"Builds software tools for distributed teams","industry":"Software","headquartersCountry":"India"}
            """.formatted(UUID.randomUUID().toString().substring(0, 8));
        MvcResult companyResult = mvc.perform(post("/api/v1/companies")
                .header("Authorization", recruiterHeader)
                .contentType(MediaType.APPLICATION_JSON)
                .content(companyBody))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.verified").value(false))
            .andReturn();
        String companyId = json.readTree(companyResult.getResponse().getContentAsString()).path("id").asText();
        mvc.perform(put("/api/v1/companies/" + companyId + "/profile")
                .header("Authorization", recruiterHeader).contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"description":"Builds software tools for distributed teams","website":"https://example.test",
                     "industry":"Software","headquartersCountry":"India","employeeCountRange":"201-500",
                     "foundedYear":2012,"cultureSummary":"Small, collaborative engineering teams.",
                     "benefits":["Health insurance","Learning budget"]}
                    """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.employeeCountRange").value("201-500"))
            .andExpect(jsonPath("$.benefits.length()").value(2));

        String jobBody = """
            {"companyId":"%s","title":"Platform Engineer","description":"Build and support production platform services.",
             "responsibilities":"Build APIs and operate services.","city":"Bengaluru","country":"India","currency":"INR",
             "salaryMin":1200000,"salaryMax":1800000,"experienceMinYears":2,"experienceMaxYears":5,
             "employmentType":"FULL_TIME","workMode":"HYBRID","requiredSkills":["Java","PostgreSQL"],
             "screeningQuestions":[{"prompt":"Are you legally authorized to work in India?","answerType":"YES_NO","required":true},
               {"prompt":"How many years of production Java experience do you have?","answerType":"TEXT","required":true}]}
            """.formatted(companyId);
        MvcResult jobResult = mvc.perform(post("/api/v1/jobs").header("Authorization", recruiterHeader)
                .contentType(MediaType.APPLICATION_JSON).content(jobBody))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("OPEN"))
            .andReturn();
        String jobId = json.readTree(jobResult.getResponse().getContentAsString()).path("id").asText();
        mvc.perform(get("/api/v1/jobs?q=PostgreSQL&country=India&employmentType=FULL_TIME"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalElements").value(1))
            .andExpect(jsonPath("$.content[0].company.name").value("Example Systems"));
        mvc.perform(get("/api/v1/jobs?experienceMin=3&experienceMax=5"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1));
        mvc.perform(get("/api/v1/jobs?experienceMin=6"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));

        JsonNode candidate = register("candidate-" + UUID.randomUUID() + "@example.test", "CANDIDATE");
        String candidateHeader = "Bearer " + candidate.path("accessToken").asText();
        mvc.perform(get("/api/v1/candidates/me/profile").header("Authorization", candidateHeader))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.skills").isArray());
        mvc.perform(put("/api/v1/candidates/me/profile")
                .header("Authorization", candidateHeader).contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"headline":"Platform developer","summary":"Builds backend services","city":"Bengaluru","country":"India",
                     "experienceYears":3,"remotePreferred":false,"desiredCurrency":"INR","desiredSalaryMin":1200000,
                     "desiredSalaryMax":2000000,"skills":["Java"]}
                    """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.skills[0]").value("Java"));
        mvc.perform(get("/api/v1/recommendations/jobs?size=5").header("Authorization", candidateHeader))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].job.title").value("Platform Engineer"))
            .andExpect(jsonPath("$[0].score").value(65))
            .andExpect(jsonPath("$[0].factors.skills").value(50));
        mvc.perform(post("/api/v1/ai/jobs/" + jobId + "/match")
                .header("Authorization", candidateHeader).contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"candidateSkills":["Java"]}
                    """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.score").value(50))
            .andExpect(jsonPath("$.missingSkills[0]").value("PostgreSQL"));
        mvc.perform(post("/api/v1/ai/jobs/summary")
                .header("Authorization", candidateHeader).contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"description":"A role that builds reliable platform services."}
                    """))
            .andExpect(status().isServiceUnavailable());
        JsonNode screeningQuestions = json.readTree(jobResult.getResponse().getContentAsString()).path("screeningQuestions");
        String applicationBody = """
            {"coverLetter":"I have built Java services and worked with PostgreSQL.",
             "answers":[{"questionId":"%s","answerText":"yes"},{"questionId":"%s","answerText":"4 years"}]}
            """.formatted(screeningQuestions.get(0).path("id").asText(), screeningQuestions.get(1).path("id").asText());
        mvc.perform(post("/api/v1/jobs/" + jobId + "/applications")
                .header("Authorization", candidateHeader).contentType(MediaType.APPLICATION_JSON)
                .content("{\"coverLetter\":\"Missing required screening answer\"}"))
            .andExpect(status().isBadRequest());
        MvcResult applicationResult = mvc.perform(post("/api/v1/jobs/" + jobId + "/applications")
                .header("Authorization", candidateHeader).contentType(MediaType.APPLICATION_JSON).content(applicationBody))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("SUBMITTED"))
            .andExpect(jsonPath("$.answers.length()").value(2))
            .andExpect(jsonPath("$.answers[0].question").value("Are you legally authorized to work in India?"))
            .andReturn();
        String applicationId = json.readTree(applicationResult.getResponse().getContentAsString()).path("id").asText();

        mvc.perform(post("/api/v1/jobs/" + jobId + "/applications")
                .header("Authorization", candidateHeader).contentType(MediaType.APPLICATION_JSON).content(applicationBody))
            .andExpect(status().isConflict());
        MvcResult recruiterNotifications = mvc.perform(get("/api/v1/notifications").header("Authorization", recruiterHeader))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].type").value("APPLICATION_SUBMITTED"))
            .andReturn();
        String notificationId = json.readTree(recruiterNotifications.getResponse().getContentAsString()).get(0).path("id").asText();
        mvc.perform(patch("/api/v1/notifications/" + notificationId + "/read").header("Authorization", recruiterHeader))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.readAt").isNotEmpty());

        mvc.perform(post("/api/v1/applications/" + applicationId + "/messages")
                .header("Authorization", candidateHeader).contentType(MediaType.APPLICATION_JSON)
                .content("{\"messageText\":\"Thank you for reviewing my application.\"}"))
            .andExpect(status().isCreated());
        mvc.perform(get("/api/v1/applications/" + applicationId + "/messages").header("Authorization", recruiterHeader))
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].messageText").value("Thank you for reviewing my application."));
        mvc.perform(put("/api/v1/recruiters/shortlist/" + applicationId).header("Authorization", recruiterHeader)
                .contentType(MediaType.APPLICATION_JSON).content("{\"saved\":true}"))
            .andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/recruiters/shortlist").header("Authorization", recruiterHeader))
            .andExpect(status().isOk()).andExpect(jsonPath("$[0]").value(applicationId));

        mvc.perform(patch("/api/v1/applications/" + applicationId + "/status")
                .header("Authorization", recruiterHeader).contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"status":"IN_REVIEW","note":"Initial review started"}
                    """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("IN_REVIEW"));
        mvc.perform(get("/api/v1/applications/" + applicationId + "/timeline").header("Authorization", candidateHeader))
            .andExpect(status().isOk()).andExpect(jsonPath("$[1].status").value("IN_REVIEW"));

        mvc.perform(patch("/api/v1/applications/" + applicationId + "/withdraw")
                .header("Authorization", candidateHeader))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("WITHDRAWN"));
        mvc.perform(get("/api/v1/notifications").header("Authorization", candidateHeader))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].type").value("APPLICATION_STATUS"));
    }

    @Test
    void candidateCannotCreateCompanyOrPublishAJob() throws Exception {
        JsonNode candidate = register("candidate-" + UUID.randomUUID() + "@example.test", "CANDIDATE");
        String companyBody = """
            {"name":"Blocked","slug":"blocked-%s","description":"Not allowed"}
            """.formatted(UUID.randomUUID().toString().substring(0, 8));
        mvc.perform(post("/api/v1/companies")
                .header("Authorization", "Bearer " + candidate.path("accessToken").asText())
                .contentType(MediaType.APPLICATION_JSON)
                .content(companyBody))
            .andExpect(status().isForbidden());
    }

    @Test
    void refreshRotatesTheOpaqueTokenAndRejectsThePreviousValue() throws Exception {
        JsonNode candidate = register("refresh-" + UUID.randomUUID() + "@example.test", "CANDIDATE");
        String oldRefreshToken = candidate.path("refreshToken").asText();
        MvcResult refreshResult = mvc.perform(post("/api/v1/auth/refresh")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"refreshToken":"%s"}
                    """.formatted(oldRefreshToken)))
            .andExpect(status().isOk())
            .andReturn();
        String newRefreshToken = json.readTree(refreshResult.getResponse().getContentAsString()).path("refreshToken").asText();
        org.junit.jupiter.api.Assertions.assertNotEquals(oldRefreshToken, newRefreshToken);

        mvc.perform(post("/api/v1/auth/refresh")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"refreshToken":"%s"}
                    """.formatted(oldRefreshToken)))
            .andExpect(status().isUnauthorized());

        mvc.perform(post("/api/v1/auth/logout")
                .header("Authorization", "Bearer " + json.readTree(refreshResult.getResponse().getContentAsString()).path("accessToken").asText())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"refreshToken":"%s"}
                    """.formatted(newRefreshToken)))
            .andExpect(status().isOk());

        mvc.perform(post("/api/v1/auth/refresh")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"refreshToken":"%s"}
                    """.formatted(newRefreshToken)))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void passwordResetAndEmailVerificationUseSingleUseTokens() throws Exception {
        String email = "lifecycle-" + UUID.randomUUID() + "@example.test";
        register(email, "CANDIDATE");
        MvcResult verificationRequest = mvc.perform(post("/api/v1/auth/email-verification/request")
                .contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"%s\"}".formatted(email)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.developmentToken").isNotEmpty())
            .andReturn();
        String verificationToken = json.readTree(verificationRequest.getResponse().getContentAsString()).path("developmentToken").asText();
        mvc.perform(post("/api/v1/auth/email-verification/confirm")
                .contentType(MediaType.APPLICATION_JSON).content("{\"token\":\"%s\"}".formatted(verificationToken)))
            .andExpect(status().isOk());
        mvc.perform(post("/api/v1/auth/email-verification/confirm")
                .contentType(MediaType.APPLICATION_JSON).content("{\"token\":\"%s\"}".formatted(verificationToken)))
            .andExpect(status().isBadRequest());

        MvcResult resetRequest = mvc.perform(post("/api/v1/auth/password-reset/request")
                .contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"%s\"}".formatted(email)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.developmentToken").isNotEmpty())
            .andReturn();
        String resetToken = json.readTree(resetRequest.getResponse().getContentAsString()).path("developmentToken").asText();
        mvc.perform(post("/api/v1/auth/password-reset/complete")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"token\":\"%s\",\"password\":\"New-Secure-Password-2026\"}".formatted(resetToken)))
            .andExpect(status().isOk());
        mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"%s\",\"password\":\"Correct-Horse-9-Battery\"}".formatted(email)))
            .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"%s\",\"password\":\"New-Secure-Password-2026\"}".formatted(email)))
            .andExpect(status().isOk());
    }

    @Test
    void resumeUploadIsPrivateAndAccountExportAndDeletionWork() throws Exception {
        JsonNode candidate = register("resume-" + UUID.randomUUID() + "@example.test", "CANDIDATE");
        String candidateHeader = "Bearer " + candidate.path("accessToken").asText();
        mvc.perform(put("/api/v1/accounts/me/consents").header("Authorization", candidateHeader)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"consents\":[{\"consentType\":\"TERMS_OF_SERVICE\",\"version\":\"2026-1\",\"accepted\":true},{\"consentType\":\"MARKETING_EMAIL\",\"version\":\"2026-1\",\"accepted\":false}]}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].consentType").value("MARKETING_EMAIL"));
        mvc.perform(post("/api/v1/saved-searches").header("Authorization", candidateHeader)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Private saved search\",\"queryText\":\"Backend\",\"notifyEmail\":false}"))
            .andExpect(status().isCreated());
        MockMultipartFile resume = new MockMultipartFile("file", "candidate-resume.pdf", "application/pdf", createResumePdf());
        MvcResult upload = mvc.perform(multipart("/api/v1/resumes").file(resume).header("Authorization", candidateHeader))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.displayName").value("candidate-resume.pdf"))
            .andReturn();
        String resumeId = json.readTree(upload.getResponse().getContentAsString()).path("id").asText();
        mvc.perform(get("/api/v1/resumes/" + resumeId + "/download").header("Authorization", candidateHeader))
            .andExpect(status().isOk())
            .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")));
        mvc.perform(get("/api/v1/resumes/" + resumeId + "/parsed").header("Authorization", candidateHeader))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.extractedText").value("Resume body"));
        JsonNode stranger = register("stranger-" + UUID.randomUUID() + "@example.test", "CANDIDATE");
        mvc.perform(get("/api/v1/resumes/" + resumeId + "/download")
                .header("Authorization", "Bearer " + stranger.path("accessToken").asText()))
            .andExpect(status().isForbidden());
        mvc.perform(delete("/api/v1/resumes/" + resumeId).header("Authorization", candidateHeader))
            .andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/accounts/me/export").header("Authorization", candidateHeader))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.account.email").value(candidate.path("user").path("email").asText()))
            .andExpect(jsonPath("$.consents.length()").value(2))
            .andExpect(jsonPath("$.savedSearches.length()").value(1));
        mvc.perform(delete("/api/v1/accounts/me").header("Authorization", candidateHeader))
            .andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/candidates/me/profile").header("Authorization", candidateHeader))
            .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/accounts/me/consents").header("Authorization", candidateHeader))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void reviewModerationAndAdminAuditAreRoleProtected() throws Exception {
        String recruiterEmail = "reviewer-" + UUID.randomUUID() + "@example.test";
        JsonNode recruiter = register(recruiterEmail, "RECRUITER");
        String companyBody = """
            {"name":"Review Systems","slug":"review-%s","description":"Builds services"}
            """.formatted(UUID.randomUUID().toString().substring(0, 8));
        MvcResult company = mvc.perform(post("/api/v1/companies")
                .header("Authorization", "Bearer " + recruiter.path("accessToken").asText())
                .contentType(MediaType.APPLICATION_JSON).content(companyBody))
            .andExpect(status().isCreated()).andReturn();
        String companyId = json.readTree(company.getResponse().getContentAsString()).path("id").asText();
        JsonNode candidate = register("review-candidate-" + UUID.randomUUID() + "@example.test", "CANDIDATE");
        MvcResult review = mvc.perform(post("/api/v1/companies/" + companyId + "/reviews")
                .header("Authorization", "Bearer " + candidate.path("accessToken").asText())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"rating":5,"reviewText":"Supportive team and clear communication.","reviewType":"EMPLOYEE",
                     "jobTitle":"Engineer","country":"India","salaryCurrency":"INR","annualSalary":1500000}
                    """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("PENDING"))
            .andReturn();
        String reviewId = json.readTree(review.getResponse().getContentAsString()).path("id").asText();
        mvc.perform(get("/api/v1/companies/" + companyId + "/intelligence"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.reviewCount").value(0));

        Account admin = accounts.save(new Account("admin-" + UUID.randomUUID() + "@example.test",
            passwords.encode("Administrator-Password-2026"), "Platform Admin", AccountRole.ADMIN));
        MvcResult login = mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"%s\",\"password\":\"Administrator-Password-2026\"}".formatted(admin.getEmail())))
            .andExpect(status().isOk()).andReturn();
        String adminHeader = "Bearer " + json.readTree(login.getResponse().getContentAsString()).path("accessToken").asText();
        mvc.perform(patch("/api/v1/admin/reviews/" + reviewId + "/moderation").header("Authorization", adminHeader)
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"PUBLISHED\",\"note\":\"Passed moderation\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("PUBLISHED"));
        mvc.perform(get("/api/v1/companies/" + companyId + "/intelligence"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.averageRating").value(5.0))
            .andExpect(jsonPath("$.reviewCount").value(1));
        mvc.perform(get("/api/v1/admin/audit").header("Authorization", adminHeader))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].action").value("REVIEW_MODERATED"));
        mvc.perform(get("/api/v1/admin/users").header("Authorization", "Bearer " + candidate.path("accessToken").asText()))
            .andExpect(status().isForbidden());
    }

    @Test
    void companyRecruiterCanManageRolesAndApplicationsAndCandidateGetsSavedSearchAlertsAndCalendar() throws Exception {
        JsonNode owner = register("owner-" + UUID.randomUUID() + "@example.test", "RECRUITER");
        String ownerHeader = "Bearer " + owner.path("accessToken").asText();
        MvcResult companyResult = mvc.perform(post("/api/v1/companies").header("Authorization", ownerHeader)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Member Systems\",\"slug\":\"member-%s\",\"description\":\"Platform products\"}"
                    .formatted(UUID.randomUUID().toString().substring(0, 8))))
            .andExpect(status().isCreated()).andReturn();
        String companyId = json.readTree(companyResult.getResponse().getContentAsString()).path("id").asText();

        JsonNode member = register("member-" + UUID.randomUUID() + "@example.test", "RECRUITER");
        String memberHeader = "Bearer " + member.path("accessToken").asText();
        mvc.perform(post("/api/v1/companies/" + companyId + "/members").header("Authorization", ownerHeader)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"%s\",\"permission\":\"RECRUITER\"}"
                    .formatted(member.path("user").path("email").asText())))
            .andExpect(status().isOk()).andExpect(jsonPath("$.permission").value("RECRUITER"));

        JsonNode candidate = register("alerts-" + UUID.randomUUID() + "@example.test", "CANDIDATE");
        String candidateHeader = "Bearer " + candidate.path("accessToken").asText();
        MvcResult savedSearchResult = mvc.perform(post("/api/v1/saved-searches").header("Authorization", candidateHeader)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"name":"Platform roles","queryText":"Platform","country":"India","city":"Bengaluru",
                     "employmentType":"FULL_TIME","workMode":"HYBRID","salaryMin":1000000,"currency":"INR","notifyEmail":false}
                    """))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.name").value("Platform roles")).andReturn();
        String savedSearchId = json.readTree(savedSearchResult.getResponse().getContentAsString()).path("id").asText();

        String jobBody = """
            {"companyId":"%s","title":"Platform Engineer","description":"Build platform services.","city":"Bengaluru",
             "country":"India","currency":"INR","salaryMin":1200000,"salaryMax":1800000,
             "employmentType":"FULL_TIME","workMode":"HYBRID","requiredSkills":["Java"]}
            """.formatted(companyId);
        MvcResult jobResult = mvc.perform(post("/api/v1/jobs").header("Authorization", memberHeader)
                .contentType(MediaType.APPLICATION_JSON).content(jobBody))
            .andExpect(status().isCreated()).andReturn();
        String jobId = json.readTree(jobResult.getResponse().getContentAsString()).path("id").asText();
        mvc.perform(get("/api/v1/jobs/suggestions?q=Platform&limit=5"))
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].type").isNotEmpty());
        mvc.perform(post("/api/v1/jobs").header("Authorization", ownerHeader)
                .contentType(MediaType.APPLICATION_JSON).content(jobBody))
            .andExpect(status().isConflict());
        mvc.perform(get("/api/v1/notifications").header("Authorization", candidateHeader))
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].type").value("JOB_ALERT"))
            .andExpect(jsonPath("$[0].message").value("Platform Engineer at Member Systems"));
        mvc.perform(get("/api/v1/saved-searches").header("Authorization", candidateHeader))
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].id").value(savedSearchId));

        MvcResult application = mvc.perform(post("/api/v1/jobs/" + jobId + "/applications").header("Authorization", candidateHeader)
                .contentType(MediaType.APPLICATION_JSON).content("{\"coverLetter\":\"I build platform services.\"}"))
            .andExpect(status().isOk()).andReturn();
        String applicationId = json.readTree(application.getResponse().getContentAsString()).path("id").asText();
        mvc.perform(get("/api/v1/applications").header("Authorization", memberHeader))
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].id").value(applicationId));
        mvc.perform(get("/api/v1/recruiters/pipeline").header("Authorization", memberHeader))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalApplications").value(1))
            .andExpect(jsonPath("$.byStatus.SUBMITTED").value(1))
            .andExpect(jsonPath("$.jobs[0].jobTitle").value("Platform Engineer"));
        mvc.perform(post("/api/v1/recruiters/applications/" + applicationId + "/notes").header("Authorization", memberHeader)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"noteText\":\"Check platform operations experience during the first call.\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.noteText").value("Check platform operations experience during the first call."));
        mvc.perform(get("/api/v1/recruiters/applications/" + applicationId + "/notes").header("Authorization", memberHeader))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].noteText").value("Check platform operations experience during the first call."));
        mvc.perform(get("/api/v1/recruiters/applications/" + applicationId + "/notes").header("Authorization", candidateHeader))
            .andExpect(status().isForbidden());

        java.time.Instant reminderCheck = java.time.Instant.now();
        String startsAt = reminderCheck.plusSeconds(24 * 3600 + 120).toString();
        MvcResult interview = mvc.perform(post("/api/v1/interviews/applications/" + applicationId).header("Authorization", memberHeader)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"startsAt\":\"%s\",\"durationMinutes\":45,\"timezone\":\"Asia/Kolkata\",\"meetingUrl\":\"https://meet.example.test/room\",\"notes\":\"Technical conversation\"}"
                    .formatted(startsAt)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("SCHEDULED")).andReturn();
        String interviewId = json.readTree(interview.getResponse().getContentAsString()).path("id").asText();
        org.junit.jupiter.api.Assertions.assertEquals(1, reminders.sendDueReminders(reminderCheck));
        org.junit.jupiter.api.Assertions.assertEquals(0, reminders.sendDueReminders(reminderCheck));
        mvc.perform(get("/api/v1/notifications").header("Authorization", candidateHeader))
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].type").value("INTERVIEW_REMINDER"));
        mvc.perform(get("/api/v1/interviews/" + interviewId + "/calendar").header("Authorization", candidateHeader))
            .andExpect(status().isOk()).andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.content()
                .string(org.hamcrest.Matchers.containsString("BEGIN:VCALENDAR")));
        mvc.perform(patch("/api/v1/interviews/" + interviewId + "/response").header("Authorization", candidateHeader)
                .contentType(MediaType.APPLICATION_JSON).content("{\"response\":\"ACCEPTED\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.candidateResponse").value("ACCEPTED"));
        mvc.perform(patch("/api/v1/interviews/" + interviewId + "/cancel").header("Authorization", ownerHeader))
            .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("CANCELLED"));
        mvc.perform(delete("/api/v1/saved-searches/" + savedSearchId).header("Authorization", candidateHeader))
            .andExpect(status().isNoContent());

        MvcResult report = mvc.perform(post("/api/v1/reports").header("Authorization", candidateHeader)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"subjectType\":\"JOB\",\"subjectId\":\"%s\",\"category\":\"FRAUD\",\"details\":\"The employer requested payment to apply.\"}"
                    .formatted(jobId)))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("PENDING")).andReturn();
        String reportId = json.readTree(report.getResponse().getContentAsString()).path("id").asText();
        Account admin = accounts.save(new Account("admin-reports-" + UUID.randomUUID() + "@example.test",
            passwords.encode("Administrator-Password-2026"), "Platform Admin", AccountRole.ADMIN));
        MvcResult adminLogin = mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"%s\",\"password\":\"Administrator-Password-2026\"}".formatted(admin.getEmail())))
            .andExpect(status().isOk()).andReturn();
        String adminHeader = "Bearer " + json.readTree(adminLogin.getResponse().getContentAsString()).path("accessToken").asText();
        mvc.perform(get("/api/v1/admin/reports/pending").header("Authorization", adminHeader))
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].id").value(reportId));
        mvc.perform(patch("/api/v1/admin/reports/" + reportId).header("Authorization", adminHeader)
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"ACTIONED\",\"note\":\"Listing sent for verification\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ACTIONED"));
        MvcResult repeatedReport = mvc.perform(post("/api/v1/reports").header("Authorization", candidateHeader)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"subjectType\":\"JOB\",\"subjectId\":\"%s\",\"category\":\"FRAUD\",\"details\":\"The listing is still active.\"}"
                    .formatted(jobId)))
            .andExpect(status().isCreated()).andReturn();
        String repeatedReportId = json.readTree(repeatedReport.getResponse().getContentAsString()).path("id").asText();
        mvc.perform(patch("/api/v1/admin/reports/" + repeatedReportId).header("Authorization", adminHeader)
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"DISMISSED\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("DISMISSED"));
        mvc.perform(get("/api/v1/admin/overview").header("Authorization", adminHeader))
            .andExpect(status().isOk()).andExpect(jsonPath("$.pendingReports").value(0))
            .andExpect(jsonPath("$.applications", org.hamcrest.Matchers.greaterThanOrEqualTo(1)));
    }

    @Test
    void candidateCanMaintainStructuredProfileAndControlRecruiterVisibility() throws Exception {
        JsonNode candidate = register("profile-" + UUID.randomUUID() + "@example.test", "CANDIDATE");
        String candidateHeader = "Bearer " + candidate.path("accessToken").asText();
        mvc.perform(put("/api/v1/candidates/me/profile")
                .header("Authorization", candidateHeader).contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"headline":"Backend engineer","summary":"Builds secure services","city":"Bengaluru","country":"India",
                     "experienceYears":4,"remotePreferred":true,"desiredCurrency":"INR","desiredSalaryMin":1500000,
                     "desiredSalaryMax":2200000,"skills":["Java","PostgreSQL","TalentSearchTestSkill"],"portfolioUrl":"https://portfolio.example.test",
                     "profilePublic":true}
                    """))
            .andExpect(status().isOk()).andExpect(jsonPath("$.profilePublic").value(true)).andReturn();

        MvcResult details = mvc.perform(put("/api/v1/candidates/me/profile/details")
                .header("Authorization", candidateHeader).contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"educations":[{"institution":"Example Institute","degree":"B.Tech","fieldOfStudy":"Computer Science",
                      "city":"Bengaluru","country":"India","startDate":"2017-07-01","endDate":"2021-05-31",
                      "currentStudy":false,"description":"Graduated with distinction"}],
                     "experiences":[{"employerName":"Example Systems","jobTitle":"Software Engineer","location":"Bengaluru",
                      "description":"Built Java and PostgreSQL services","startDate":"2021-06-01","currentRole":true}],
                     "certifications":[{"name":"Cloud Developer","issuer":"Example Academy","credentialId":"CERT-1",
                      "credentialUrl":"https://certs.example.test/1","issuedAt":"2023-01-01"}],
                     "projects":[{"name":"Hiring Insights","description":"A role-based analytics project",
                      "projectUrl":"https://projects.example.test/hiring","startDate":"2023-02-01","skills":["Java","PostgreSQL"]}]}
                    """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.educations[0].degree").value("B.Tech"))
            .andExpect(jsonPath("$.experiences[0].currentRole").value(true))
            .andExpect(jsonPath("$.certifications[0].credentialId").value("CERT-1"))
            .andExpect(jsonPath("$.projects[0].skills").isArray())
            .andExpect(jsonPath("$.completionPercent").value(100))
            .andReturn();
        String candidateId = json.readTree(details.getResponse().getContentAsString()).path("accountId").asText();
        mvc.perform(get("/api/v1/recruiters/candidates?skill=TalentSearchTestSkill&city=Bengaluru&country=India&minExperience=3")
                .header("Authorization", candidateHeader))
            .andExpect(status().isForbidden());

        JsonNode recruiter = register("profile-recruiter-" + UUID.randomUUID() + "@example.test", "RECRUITER");
        String recruiterHeader = "Bearer " + recruiter.path("accessToken").asText();
        mvc.perform(get("/api/v1/recruiters/candidates?skill=TalentSearchTestSkill&city=Bengaluru&country=India&minExperience=3")
                .header("Authorization", recruiterHeader))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalElements").value(1))
            .andExpect(jsonPath("$.content[0].fullName").value("Test User"))
            .andExpect(jsonPath("$.content[0].email").doesNotExist())
            .andExpect(jsonPath("$.content[0].educations[0].institution").value("Example Institute"));
        mvc.perform(get("/api/v1/recruiters/candidates/" + candidateId).header("Authorization", recruiterHeader))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.certifications[0].credentialId").doesNotExist());

        mvc.perform(put("/api/v1/candidates/me/profile")
                .header("Authorization", candidateHeader).contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"headline":"Backend engineer","summary":"Builds secure services","city":"Bengaluru","country":"India",
                     "experienceYears":4,"remotePreferred":true,"desiredCurrency":"INR","desiredSalaryMin":1500000,
                     "desiredSalaryMax":2200000,"skills":["Java","PostgreSQL"],"portfolioUrl":"https://portfolio.example.test",
                     "profilePublic":false}
                    """))
            .andExpect(status().isOk()).andExpect(jsonPath("$.profilePublic").value(false));
        mvc.perform(get("/api/v1/recruiters/candidates?skill=TalentSearchTestSkill").header("Authorization", recruiterHeader))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));
        mvc.perform(get("/api/v1/recruiters/candidates/" + candidateId).header("Authorization", recruiterHeader))
            .andExpect(status().isNotFound());
    }

    private JsonNode register(String email, String role) throws Exception {
        String request = """
            {"email":"%s","password":"Correct-Horse-9-Battery","fullName":"Test User","role":"%s"}
            """.formatted(email, role);
        MvcResult result = mvc.perform(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON).content(request))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.accessToken").isNotEmpty())
            .andReturn();
        return json.readTree(result.getResponse().getContentAsString());
    }

    private static byte[] createResumePdf() throws Exception {
        try (var document = new org.apache.pdfbox.pdmodel.PDDocument();
             var output = new java.io.ByteArrayOutputStream()) {
            var page = new org.apache.pdfbox.pdmodel.PDPage();
            document.addPage(page);
            try (var content = new org.apache.pdfbox.pdmodel.PDPageContentStream(document, page)) {
                content.beginText();
                content.setFont(new org.apache.pdfbox.pdmodel.font.PDType1Font(
                    org.apache.pdfbox.pdmodel.font.Standard14Fonts.FontName.HELVETICA), 12);
                content.newLineAtOffset(50, 700);
                content.showText("Resume body");
                content.endText();
            }
            document.save(output);
            return output.toByteArray();
        }
    }
}
