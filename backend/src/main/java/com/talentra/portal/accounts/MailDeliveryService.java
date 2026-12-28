package com.talentra.portal.accounts;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@Service
public class MailDeliveryService {
    private static final Logger log = LoggerFactory.getLogger(MailDeliveryService.class);
    private final JavaMailSender sender;
    private final boolean enabled;
    private final String from;
    public MailDeliveryService(JavaMailSender sender, @Value("\u0024{app.mail.enabled:false}") boolean enabled,
                               @Value("\u0024{app.mail.from:no-reply@talentra.local}") String from) {
        this.sender = sender; this.enabled = enabled; this.from = from;
    }
    public boolean enabled() { return enabled; }
    public void send(String recipient, String subject, String body) {
        if (!enabled) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Email delivery is not configured");
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(from); message.setTo(recipient); message.setSubject(subject); message.setText(body);
            sender.send(message);
        } catch (RuntimeException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Email delivery failed", exception);
        }
    }
    public boolean sendIfEnabled(String recipient, String subject, String body) {
        if (!enabled) return false;
        try { send(recipient, subject, body); return true; }
        catch (RuntimeException exception) {
            log.warn("Email delivery failed for {}: {}", recipient, exception.getMessage());
            return false;
        }
    }
}
