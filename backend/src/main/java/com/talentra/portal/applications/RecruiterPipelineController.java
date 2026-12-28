package com.talentra.portal.applications;

import com.talentra.portal.applications.RecruiterPipelineService.CreateNoteRequest;
import com.talentra.portal.applications.RecruiterPipelineService.NoteResponse;
import com.talentra.portal.applications.RecruiterPipelineService.PipelineSummary;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/recruiters")
public class RecruiterPipelineController {
    private final RecruiterPipelineService service;
    public RecruiterPipelineController(RecruiterPipelineService service) { this.service = service; }

    @GetMapping("/pipeline")
    public PipelineSummary pipeline(@AuthenticationPrincipal Jwt jwt) {
        return service.pipeline(UUID.fromString(jwt.getSubject()));
    }

    @GetMapping("/applications/{applicationId}/notes")
    public List<NoteResponse> notes(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID applicationId) {
        return service.listNotes(UUID.fromString(jwt.getSubject()), applicationId);
    }

    @PostMapping("/applications/{applicationId}/notes")
    public NoteResponse addNote(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID applicationId,
                                @Valid @RequestBody CreateNoteRequest request) {
        return service.addNote(UUID.fromString(jwt.getSubject()), applicationId, request);
    }
}
