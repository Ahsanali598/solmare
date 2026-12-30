package com.solmare.notifications;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.stereotype.Component;

@Component
class SmtpEmailSender implements EmailSender {
    private static final Logger log = LoggerFactory.getLogger(SmtpEmailSender.class);
    private final JavaMailSenderImpl mail;
    private final String account;
    private final boolean ready;

    SmtpEmailSender(JavaMailSenderImpl mail, @Value("${spring.mail.username}") String account, @Value("${spring.mail.password}") String password) {
        this.mail = mail;
        this.account = account.strip();
        ready = !account.isBlank() && !password.isBlank();
        mail.setUsername(this.account);
        // Google shows app passwords in four groups, and the spaces are not part of them.
        mail.setPassword(isGmail() ? password.replaceAll("\\s", "") : password);
    }

    @Override
    public boolean isReady() {
        return ready;
    }

    @Override
    public void send(String to, String subject, String text) {
        var message = new SimpleMailMessage();
        message.setFrom("Solmare <" + account + ">");
        message.setTo(to);
        message.setSubject(subject);
        message.setText(text);
        try {
            mail.send(message);
        } catch (MailAuthenticationException e) {
            // Says what looks wrong without showing either value.
            log.error("The email account refused the login. MAIL_USER is a full address: {}. MAIL_PASSWORD looks like a Google app password: {}",
                    account.contains("@"), mail.getPassword().matches("[a-z]{16}"));
            throw e;
        }
    }

    private boolean isGmail() {
        return mail.getHost() != null && mail.getHost().endsWith("gmail.com");
    }
}
