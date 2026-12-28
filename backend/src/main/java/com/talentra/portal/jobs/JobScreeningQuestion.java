package com.talentra.portal.jobs;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "job_screening_questions")
public class JobScreeningQuestion {
    @Id private UUID id;
    @ManyToOne(optional = false) @JoinColumn(name = "job_id", nullable = false) private JobPosting job;
    @Column(nullable = false, length = 1000) private String prompt;
    @Enumerated(EnumType.STRING) @Column(name = "answer_type", nullable = false, length = 20) private ScreeningQuestionType answerType;
    @Column(nullable = false) private boolean required;
    @Column(name = "display_order", nullable = false) private int displayOrder;
    @ElementCollection
    @CollectionTable(name = "job_screening_options", joinColumns = @JoinColumn(name = "question_id"))
    @Column(name = "option_text", nullable = false, length = 240)
    @OrderColumn(name = "display_order")
    private List<String> options = new ArrayList<>();

    protected JobScreeningQuestion() {}

    JobScreeningQuestion(JobPosting job, String prompt, ScreeningQuestionType answerType, boolean required,
                         int displayOrder, List<String> options) {
        this.id = UUID.randomUUID();
        this.job = job;
        this.prompt = prompt.trim();
        this.answerType = answerType;
        this.required = required;
        this.displayOrder = displayOrder;
        if (options != null) this.options.addAll(options.stream().map(String::trim).toList());
    }

    public UUID getId() { return id; }
    public UUID getJobId() { return job.getId(); }
    public String getPrompt() { return prompt; }
    public ScreeningQuestionType getAnswerType() { return answerType; }
    public boolean isRequired() { return required; }
    public int getDisplayOrder() { return displayOrder; }
    public List<String> getOptions() { return List.copyOf(options); }
}
