package com.talentra.portal.ai;

import com.talentra.portal.jobs.JobDtos.JobResponse;
import com.talentra.portal.jobs.JobService;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class AiService {
    private final OpenAiService openAi;
    private final JobService jobs;
    public AiService(OpenAiService openAi, JobService jobs) {
        this.openAi = openAi;
        this.jobs = jobs;
    }

    public AiDtos.JobMatchResponse match(UUID jobId, Set<String> candidateSkills) {
        JobResponse job = jobs.get(jobId);
        Set<String> required = new LinkedHashSet<>();
        job.requiredSkills().forEach(skill -> required.add(skill.toLowerCase(Locale.ROOT)));
        Set<String> provided = new LinkedHashSet<>();
        if (candidateSkills != null) candidateSkills.forEach(skill -> provided.add(skill.toLowerCase(Locale.ROOT)));
        List<String> matched = job.requiredSkills().stream().filter(skill -> provided.contains(skill.toLowerCase(Locale.ROOT))).sorted().toList();
        List<String> missing = job.requiredSkills().stream().filter(skill -> !provided.contains(skill.toLowerCase(Locale.ROOT))).sorted().toList();
        int score = required.isEmpty() ? 0 : Math.round((matched.size() * 100f) / required.size());
        String explanation = required.isEmpty()
            ? "This job does not list structured skills, so a skills score cannot be calculated."
            : "The score is based on " + matched.size() + " of " + required.size() + " listed skills; it does not assess experience or other qualifications.";
        return new AiDtos.JobMatchResponse(jobId, score, matched, missing, explanation);
    }

    public AiDtos.TextResponse summarize(String description) {
        return openAi.generate("Summarize job descriptions in plain language. Keep responsibilities, required qualifications, location, and employment terms accurate. Do not invent details.",
            "Summarize this job description in at most 6 concise bullet points:\n\n" + description);
    }

    public AiDtos.TextResponse analyzeResume(AiDtos.ResumeAnalysisRequest request) {
        return openAi.generate(
            "Review only the user-provided resume and job description. Do not infer protected attributes or invent achievements. Return practical, evidence-based suggestions and clearly distinguish missing evidence from missing skills.",
            "Compare this resume with the job description. Return sections: Strengths, Relevant evidence, Skills to clarify, and Resume improvements.\n\nRESUME:\n"
                + request.resumeText() + "\n\nJOB DESCRIPTION:\n" + request.jobDescription()
        );
    }

    public AiDtos.TextResponse interviewQuestions(String description) {
        return openAi.generate("Create fair, role-specific interview questions from the supplied job description. Do not ask about protected or personal characteristics.",
            "Write 8 interview questions with a short note explaining what each question evaluates:\n\n" + description);
    }
}
