package com.solmare.notifications;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

@Component
class SmtpEmailSender implements EmailSender {
    private final JavaMailSender mail;
    private final String account;
    private final boolean ready;

    SmtpEmailSender(JavaMailSender mail, @Value("${spring.mail.username}") String account, @Value("${spring.mail.password}") String password) {
        this.mail = mail;
        this.account = account;
        ready = !account.isBlank() && !password.isBlank();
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
        mail.send(message);
    }
}
