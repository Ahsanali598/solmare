package com.solmare.notifications;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.mail.javamail.JavaMailSenderImpl;

class SmtpEmailSenderTest {
    private static JavaMailSenderImpl server(String host, String user, String password) {
        var mail = new JavaMailSenderImpl();
        mail.setHost(host);
        new SmtpEmailSender(mail, user, password);
        return mail;
    }

    @Test
    void googleAppPasswordsMayBePastedWithSpaces() {
        var mail = server("smtp.gmail.com", " team@people.example ", "abcd efgh ijkl mnop ");
        assertThat(mail.getUsername()).isEqualTo("team@people.example");
        assertThat(mail.getPassword()).isEqualTo("abcdefghijklmnop");
    }

    @Test
    void otherPasswordsStayAsTheyAre() {
        assertThat(server("mail.people.example", "team", "two words").getPassword()).isEqualTo("two words");
    }
}
