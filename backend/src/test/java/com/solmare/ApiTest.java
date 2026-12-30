package com.solmare;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;

import com.solmare.crm.CrmClient;
import com.solmare.notifications.EmailSender;
import com.solmare.staff.StaffMember;
import java.sql.SQLException;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.flyway.autoconfigure.FlywayMigrationStrategy;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

/** Runs the whole app against a real PostgreSQL with the sample data. Each test is undone afterwards. */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
@Import(ApiTest.Setup.class)
public abstract class ApiTest {
    protected static final String ADMIN = "admin";
    protected static final String OPERATIONS = "operations";
    /** Ines, who has the trips with odd numbers. */
    protected static final String CONCIERGE = "concierge";
    protected static boolean crmDown;

    @Autowired protected MockMvc mvc;
    @Autowired protected JdbcClient db;
    @Autowired protected Clock clock;

    protected static boolean emailRefused;
    /** Emails that would have been sent: address, subject and text. */
    protected static final List<String[]> EMAILS = new java.util.concurrent.CopyOnWriteArrayList<>();

    @TestConfiguration
    static class Setup {
        /** Starts from an empty schema, but only ever in a database made for tests. */
        @Bean
        FlywayMigrationStrategy cleanFirst() {
            return (Flyway flyway) -> {
                try (var connection = flyway.getConfiguration().getDataSource().getConnection()) {
                    if (!connection.getCatalog().endsWith("_test")) throw new IllegalStateException("Tests need a database whose name ends in _test");
                } catch (SQLException e) {
                    throw new IllegalStateException(e);
                }
                flyway.clean();
                flyway.migrate();
            };
        }

        @Bean
        @Primary
        EmailSender emailsKeptInMemory() {
            return new EmailSender() {
                @Override
                public boolean isReady() {
                    return true;
                }

                @Override
                public void send(String to, String subject, String text) {
                    if (emailRefused) throw new org.springframework.mail.MailAuthenticationException("refused");
                    EMAILS.add(new String[] {to, subject, text});
                }
            };
        }

        @Bean
        @Primary
        CrmClient crmThatCanFail() {
            return contact -> {
                if (crmDown) throw new CrmClient.CrmUnavailable();
            };
        }
    }

    /** Sends JSON as one person. who is the first part of a sample email, or null for nobody. */
    protected ResultActions send(String who, String method, String path, String json) throws Exception {
        var request = request(HttpMethod.valueOf(method), path).with(csrf());
        if (json != null) request.contentType(MediaType.APPLICATION_JSON).content(json);
        if (who != null) {
            var staff = db.sql("select id, name, email, role from staff where email = :email").param("email", who + "@solmare.example").query(StaffMember.class).single();
            request.with(authentication(UsernamePasswordAuthenticationToken.authenticated(staff, null, AuthorityUtils.createAuthorityList("ROLE_" + staff.role()))));
        }
        return mvc.perform(request);
    }

    protected ResultActions read(String who, String path) throws Exception {
        return send(who, "GET", path, null);
    }

    protected LocalDate day(int offset) {
        return LocalDate.now(clock).plusDays(offset);
    }

    protected UUID trip(int number) {
        return id("select id from trips where number = " + number);
    }

    protected UUID villa(String name) {
        return id("select id from villas where name = '" + name + "'");
    }

    protected UUID vehicle(int number) {
        return id("select id from vehicles where plate = 'SAMPLE 0" + number + "'");
    }

    protected UUID contact(String name) {
        return id("select id from contacts where name = '" + name + "'");
    }

    protected UUID staff(String mailbox) {
        return id("select id from staff where email = '" + mailbox + "@solmare.example'");
    }

    protected UUID id(String sql) {
        return db.sql(sql).query(UUID.class).single();
    }

    protected String tripJson(String villa, int start, int end, int party) {
        return """
                {"villaId":"%s","guestId":"%s","conciergeId":"%s","partySize":%d,"start":"%s","end":"%s","arrives":"16:00","departs":"10:00","notes":""}"""
                .formatted(villa(villa), contact("Jonas Rask"), staff(CONCIERGE), party, day(start), day(end));
    }

    protected String transferJson(int trip, int vehicle, int day, String from, String until) {
        return """
                {"tripId":"%s","vehicleId":"%s","date":"%s","from":"%s","until":"%s","pickup":"Airport","dropoff":"Villa"}"""
                .formatted(trip(trip), vehicle(vehicle), day(day), from, until);
    }
}
