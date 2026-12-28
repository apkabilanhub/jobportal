package com.talentra.portal.interviews;

import java.time.Instant;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class InterviewReminderScheduler {
    private final InterviewReminderService reminders;
    public InterviewReminderScheduler(InterviewReminderService reminders) { this.reminders = reminders; }
    @Scheduled(fixedDelayString = "${app.interviews.reminder-check-ms:300000}", initialDelayString = "${app.interviews.reminder-initial-delay-ms:30000}")
    public void check() { reminders.sendDueReminders(Instant.now()); }
}
