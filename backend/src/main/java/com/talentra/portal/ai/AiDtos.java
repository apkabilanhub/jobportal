package com.talentra.portal.ai;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.Set;
import java.util.UUID;

public final class AiDtos {
    private AiDtos() {}
    public record ResumeAnalysisRequest(@NotBlank @Size(max = 30000) String resumeText,
                                        @NotBlank @Size(max = 20000) String jobDescription) {}
    public record JobMatchRequest(Set<@NotBlank @Size(max = 100) String> candidateSkills) {}
    public record JobMatchResponse(UUID jobId, int score, java.util.List<String> matchedSkills, java.util.List<String> missingSkills,
                                   String explanation) {}
    public record TextResponse(String text, String model) {}
}
