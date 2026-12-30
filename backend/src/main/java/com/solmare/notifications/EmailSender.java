package com.solmare.notifications;

/** Sends plain emails. */
public interface EmailSender {
    /** False until an email account is set up. */
    boolean isReady();

    /** Throws org.springframework.mail.MailException when the message cannot be handed over. */
    void send(String to, String subject, String text);
}
