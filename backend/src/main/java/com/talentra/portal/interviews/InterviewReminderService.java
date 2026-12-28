package com.talentra.portal.interviews;

import com.talentra.portal.notifications.NotificationService;
import java.time.Duration;
import java.time.Instant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class InterviewReminderService {
    private final InterviewRepository interviews;
    private final NotificationService notifications;
    public InterviewReminderService(InterviewRepository interviews, NotificationService notifications) {
        this.interviews = interviews;
        this.notifications = notifications;
    }

    @Transactional
    public int sendDueReminders(Instant now) {
        Instant target = now.plus(Duration.ofHours(24));
        Instant from = target.minus(Duration.ofMinutes(5));
        Instant to = target.plus(Duration.ofMinutes(5));
        var due = interviews.findDueReminders(from, to);
        for (ScheduledInterview interview : due) {
            String details = interview.getApplication().getJob().getTitle() + " interview starts at "
                + interview.getStartsAt().atZone(java.time.ZoneId.of(interview.getTimezone())) + ".";
            notifications.interviewReminder(interview.getApplication().getCandidate(), interview.getApplication(), details);
            notifications.interviewReminder(interview.getOrganizer(), interview.getApplication(), details);
            interview.markReminderSent();
        }
        return due.size();
    }
}
