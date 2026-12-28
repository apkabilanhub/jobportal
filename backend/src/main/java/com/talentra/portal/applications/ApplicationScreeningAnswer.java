package com.talentra.portal.applications;

import com.talentra.portal.jobs.JobScreeningQuestion;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "application_screening_answers")
public class ApplicationScreeningAnswer {
    @Id private UUID id;
    @ManyToOne(optional = false) @JoinColumn(name = "application_id", nullable = false) private JobApplication application;
    @ManyToOne @JoinColumn(name = "question_id") private JobScreeningQuestion question;
    @Column(name = "question_snapshot", nullable = false, length = 1000) private String questionSnapshot;
    @Column(name = "answer_text", nullable = false, columnDefinition = "text") private String answerText;
    @Column(name = "created_at", nullable = false) private Instant createdAt;

    protected ApplicationScreeningAnswer() {}
    ApplicationScreeningAnswer(JobApplication application, JobScreeningQuestion question, String answerText) {
        this.application = application;
        this.question = question;
        this.questionSnapshot = question.getPrompt();
        this.answerText = answerText.trim();
    }
    @PrePersist void beforeInsert() {
        if (id == null) id = UUID.randomUUID();
        if (createdAt == null) createdAt = Instant.now();
    }
    public UUID getId() { return id; }
    public UUID getQuestionId() { return question == null ? null : question.getId(); }
    public String getQuestionSnapshot() { return questionSnapshot; }
    public String getAnswerText() { return answerText; }
}
