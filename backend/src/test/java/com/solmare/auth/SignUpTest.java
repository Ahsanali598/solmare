package com.solmare.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.solmare.ApiTest;
import com.solmare.sample.SampleData;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.ResultActions;

class SignUpTest extends ApiTest {
    private static final String EMAIL = "newcomer@people.example";
    private static final String PASSWORD = "a long enough password";
    @Autowired private SampleData sampleData;

    @BeforeEach
    void emptyInbox() {
        EMAILS.clear();
    }

    private ResultActions askForCode(String email) throws Exception {
        return send(null, "POST", "/api/sign-up", "{\"email\":\"%s\"}".formatted(email));
    }

    private ResultActions confirm(String email, String code) throws Exception {
        return send(null, "POST", "/api/sign-up/confirm", "{\"email\":\"%s\",\"code\":\"%s\",\"name\":\"Nora Newcomer\",\"password\":\"%s\"}".formatted(email, code, PASSWORD));
    }

    private ResultActions signIn() throws Exception {
        return send(null, "POST", "/api/session", "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(EMAIL, PASSWORD));
    }

    private String lastCode() {
        return EMAILS.getLast()[1].substring(0, 6);
    }

    private static String wrong(String code) {
        return code.equals("000000") ? "000001" : "000000";
    }

    @Test
    void aNewPersonNeedsTheCodeAndThenAnAdmin() throws Exception {
        askForCode(EMAIL).andExpect(status().isNoContent());
        assertThat(EMAILS.getLast()[0]).isEqualTo(EMAIL);
        String code = lastCode();
        assertThat(code).matches("\\d{6}");
        confirm(EMAIL, wrong(code)).andExpect(status().isUnprocessableContent()).andExpect(jsonPath("$.field").value("code"));
        confirm(EMAIL, code).andExpect(status().isNoContent());
        confirm(EMAIL, code).andExpect(status().isUnprocessableContent());

        signIn().andExpect(status().isUnprocessableContent()).andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("waiting for an admin")));
        read(ADMIN, "/api/admin/staff").andExpect(jsonPath("$[0].email").value(EMAIL)).andExpect(jsonPath("$[0].awaitingApproval").value(true)).andExpect(jsonPath("$[0].role").value("CONCIERGE"));

        var id = id("select id from staff where email = '" + EMAIL + "'");
        send(ADMIN, "PUT", "/api/admin/staff/" + id, "{\"name\":\"Nora Newcomer\",\"email\":\"%s\",\"role\":\"OPERATIONS\",\"active\":true}".formatted(EMAIL))
                .andExpect(status().isOk()).andExpect(jsonPath("$.awaitingApproval").value(false));
        signIn().andExpect(status().isOk()).andExpect(jsonPath("$.role").value("OPERATIONS"));
    }

    @Test
    void anAccountTurnedOffLaterIsNotWaiting() throws Exception {
        db.sql("update staff set password_hash = (select password_hash from staff where email = 'admin@solmare.example') where email = 'lidia@solmare.example'").update();
        send(null, "POST", "/api/session", "{\"email\":\"lidia@solmare.example\",\"password\":\"tests-only-password\"}").andExpect(status().isUnauthorized());
    }

    @Test
    void anExistingEmailGetsTheSameAnswerButNoCode() throws Exception {
        askForCode("Admin@Solmare.example").andExpect(status().isNoContent());
        assertThat(EMAILS.getLast()[1]).isEqualTo("You already have a Solmare account");
        assertThat(EMAILS.getLast()[2]).doesNotContainPattern("\\d{6}");
    }

    @Test
    void aCodeAllowsFiveTriesAndFifteenMinutes() throws Exception {
        askForCode(EMAIL);
        String code = lastCode();
        for (int i = 0; i < 5; i++) confirm(EMAIL, wrong(code)).andExpect(status().isUnprocessableContent());
        confirm(EMAIL, code).andExpect(status().isUnprocessableContent());

        askForCode(EMAIL);
        db.sql("update sign_up_codes set created_at = created_at - interval '16 minutes'").update();
        confirm(EMAIL, lastCode()).andExpect(status().isUnprocessableContent());
    }

    @Test
    void codesAreLimitedPerEmailAndPerAddress() throws Exception {
        for (int i = 0; i < 3; i++) askForCode(EMAIL).andExpect(status().isNoContent());
        askForCode(EMAIL).andExpect(status().isTooManyRequests());
        for (int i = 0; i < 7; i++) askForCode("person" + i + "@people.example").andExpect(status().isNoContent());
        askForCode("one.more@people.example").andExpect(status().isTooManyRequests());
        assertThat(EMAILS).hasSize(10);
    }

    @Test
    void aShortPasswordDoesNotUseUpTheCode() throws Exception {
        askForCode(EMAIL);
        send(null, "POST", "/api/sign-up/confirm", "{\"email\":\"%s\",\"code\":\"%s\",\"name\":\"Nora\",\"password\":\"short\"}".formatted(EMAIL, lastCode()))
                .andExpect(status().isUnprocessableContent()).andExpect(jsonPath("$.field").value("password"));
        confirm(EMAIL, lastCode()).andExpect(status().isNoContent());
    }

    @Test
    void aNewSamplePasswordWorksAfterARestart() throws Exception {
        String admin = "{\"email\":\"admin@solmare.example\",\"password\":\"%s\"}";
        Object before = ReflectionTestUtils.getField(sampleData, "password");
        ReflectionTestUtils.setField(sampleData, "mode", "daily");
        ReflectionTestUtils.setField(sampleData, "password", "a new sample password");
        try {
            sampleData.run(null);
        } finally {
            ReflectionTestUtils.setField(sampleData, "mode", "once");
            ReflectionTestUtils.setField(sampleData, "password", before);
        }
        send(null, "POST", "/api/session", admin.formatted("a new sample password")).andExpect(status().isOk());
        send(null, "POST", "/api/session", admin.formatted(before)).andExpect(status().isUnauthorized());
    }

    @Test
    void theDailyResetKeepsRealAccounts() throws Exception {
        askForCode(EMAIL);
        confirm(EMAIL, lastCode()).andExpect(status().isNoContent());
        db.sql("insert into staff (name, email, role) values ('Invented', 'extra@solmare.example', 'CONCIERGE')").update();
        db.sql("update sample_data_loads set loaded_on = loaded_on - 1").update();
        ReflectionTestUtils.setField(sampleData, "mode", "daily");
        try {
            sampleData.run(null);
        } finally {
            ReflectionTestUtils.setField(sampleData, "mode", "once");
        }
        assertThat(db.sql("select email from staff where email in ('" + EMAIL + "', 'extra@solmare.example')").query(String.class).list()).containsExactly(EMAIL);
        signIn().andExpect(status().isUnprocessableContent());
    }
}
