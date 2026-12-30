package com.solmare.auth;

import static org.assertj.core.api.Assertions.assertThat;

import com.jayway.jsonpath.JsonPath;
import com.solmare.ApiTest;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Talks to a running server over HTTP with real cookies, because Spring's test helpers replace the CSRF protection. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Transactional(propagation = Propagation.NOT_SUPPORTED)
class SignInTest extends ApiTest {
    private static final String PASSWORD = "tests-only-password";
    private final HttpClient http = HttpClient.newHttpClient();
    @LocalServerPort private int port;
    private String csrf;

    @BeforeEach
    void openThePage() throws Exception {
        csrf = "";
        var response = call("GET", "/api/session", null, null);
        assertThat(response.statusCode()).isEqualTo(204);
        csrf = cookie(response, "XSRF-TOKEN");
    }

    @AfterEach
    void cleanUp() {
        db.sql("truncate sign_in_attempts, spring_session cascade").update();
        db.sql("update staff set active = true, role = 'CONCIERGE' where email = 'concierge@solmare.example'").update();
        db.sql("update staff set password_hash = null, sessions_valid_from = now() where email = 'pavel@solmare.example'").update();
    }

    private HttpRequest.Builder request(String method, String path, String json, String session) {
        return HttpRequest.newBuilder(URI.create("http://localhost:" + port + path)).header("Content-Type", "application/json")
                .header("Cookie", "XSRF-TOKEN=" + csrf + (session == null ? "" : "; solmare-session=" + session))
                .method(method, json == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(json));
    }

    private HttpResponse<String> call(String method, String path, String json, String session) throws Exception {
        return http.send(request(method, path, json, session).header("X-XSRF-TOKEN", csrf).build(), HttpResponse.BodyHandlers.ofString());
    }

    private int open(String path, String session) throws Exception {
        return call("GET", path, null, session).statusCode();
    }

    private HttpResponse<String> signIn(String email, String password) throws Exception {
        return call("POST", "/api/session", "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, password), null);
    }

    private String session(HttpResponse<String> response) {
        assertThat(response.statusCode()).isEqualTo(200);
        return cookie(response, "solmare-session");
    }

    private static String setCookie(HttpResponse<String> response, String name) {
        return response.headers().allValues("Set-Cookie").stream().filter(c -> c.startsWith(name + "=")).findFirst().orElseThrow();
    }

    private static String cookie(HttpResponse<String> response, String name) {
        return setCookie(response, name).split("[=;]")[1];
    }

    @Test
    void signingInGivesASafeCookieThatWorksUntilSignOut() throws Exception {
        var response = signIn("Admin@Solmare.example", PASSWORD);
        String session = session(response);
        assertThat(response.body()).contains("\"role\":\"ADMIN\"").doesNotContain("password");
        assertThat(setCookie(response, "solmare-session")).contains("HttpOnly", "Secure", "SameSite=Lax");
        assertThat(call("GET", "/api/trips", null, session).headers().firstValue("Cache-Control").orElse("")).contains("no-store");
        assertThat(call("GET", "/api/session", null, session).body()).contains("Marta Velloni");
        assertThat(call("DELETE", "/api/session", null, session).statusCode()).isEqualTo(204);
        assertThat(open("/api/trips", session)).isEqualTo(401);
    }

    @Test
    void aSessionIdPlantedBeforeSignInIsNotUsed() throws Exception {
        String first = session(signIn("concierge@solmare.example", PASSWORD));
        var again = call("POST", "/api/session", "{\"email\":\"admin@solmare.example\",\"password\":\"%s\"}".formatted(PASSWORD), first);
        assertThat(session(again)).isNotEqualTo(first);
        assertThat(open("/api/trips", first)).isEqualTo(401);
    }

    @Test
    void wrongPasswordAndUnknownEmailLookTheSame() throws Exception {
        var wrong = signIn("admin@solmare.example", "not the password");
        assertThat(wrong.statusCode()).isEqualTo(401);
        assertThat(signIn("nobody@solmare.example", "not the password").body()).isEqualTo(wrong.body());
        assertThat(signIn("pavel@solmare.example", "not the password").body()).isEqualTo(wrong.body());
    }

    @Test
    void fiveFailuresLockTheAccountEvenForTheRightPassword() throws Exception {
        for (int i = 0; i < 5; i++) assertThat(signIn("operations@solmare.example", "wrong").statusCode()).isEqualTo(401);
        assertThat(signIn("operations@solmare.example", PASSWORD).statusCode()).isEqualTo(429);
        assertThat(signIn("admin@solmare.example", PASSWORD).statusCode()).isEqualTo(200);
        db.sql("update sign_in_attempts set at = at - interval '16 minutes'").update();
        assertThat(signIn("operations@solmare.example", PASSWORD).statusCode()).isEqualTo(200);
    }

    @Test
    void oneAddressCannotTryManyAccounts() throws Exception {
        for (int i = 0; i < 30; i++) assertThat(signIn("person" + i + "@solmare.example", "wrong").statusCode()).isEqualTo(401);
        assertThat(signIn("admin@solmare.example", PASSWORD).statusCode()).isEqualTo(429);
    }

    @Test
    void aClosedAccountOrChangedRoleTakesEffectAtOnce() throws Exception {
        String session = session(signIn("concierge@solmare.example", PASSWORD));
        assertThat(open("/api/fee-rules", session)).isEqualTo(403);
        db.sql("update staff set role = 'OPERATIONS' where email = 'concierge@solmare.example'").update();
        assertThat(open("/api/fee-rules", session)).isEqualTo(200);
        db.sql("update staff set active = false where email = 'concierge@solmare.example'").update();
        assertThat(open("/api/fee-rules", session)).isEqualTo(401);
    }

    @Test
    void anOldSessionIsRefused() throws Exception {
        String session = session(signIn("admin@solmare.example", PASSWORD));
        db.sql("update spring_session set creation_time = creation_time - 13 * 3600 * 1000").update();
        assertThat(open("/api/trips", session)).isEqualTo(401);
    }

    @Test
    void aPasswordLinkWorksOnceAndEndsOlderSessions() throws Exception {
        String token = makeLink();
        assertThat(db.sql("select token_hash from password_links").query(String.class).single()).isNotEqualTo(token);
        assertThat(setPassword(token, "short").body()).contains("at least 12");
        assertThat(setPassword(token, "a long enough password").statusCode()).isEqualTo(204);
        assertThat(setPassword(token, "another long password").statusCode()).isEqualTo(422);

        String session = session(signIn("pavel@solmare.example", "a long enough password"));
        assertThat(open("/api/trips", session)).isEqualTo(200);
        assertThat(setPassword(makeLink(), "a changed password").statusCode()).isEqualTo(204);
        assertThat(open("/api/trips", session)).isEqualTo(401);
    }

    private String makeLink() throws Exception {
        String admin = session(signIn("admin@solmare.example", PASSWORD));
        return JsonPath.read(call("POST", "/api/admin/staff/" + staff("pavel") + "/password-link", null, admin).body(), "$.token");
    }

    private HttpResponse<String> setPassword(String token, String password) throws Exception {
        return call("POST", "/api/password", "{\"token\":\"%s\",\"password\":\"%s\"}".formatted(token, password), null);
    }

    @Test
    void changesNeedTheCsrfHeader() throws Exception {
        String session = session(signIn("admin@solmare.example", PASSWORD));
        // Already on, so other tests notice nothing.
        String on = "{\"on\":true}";
        var without = request("PUT", "/api/admin/flags/payments", on, session).build();
        assertThat(http.send(without, HttpResponse.BodyHandlers.ofString()).statusCode()).isEqualTo(403);
        var wrong = request("PUT", "/api/admin/flags/payments", on, session).header("X-XSRF-TOKEN", "guess").build();
        assertThat(http.send(wrong, HttpResponse.BodyHandlers.ofString()).statusCode()).isEqualTo(403);
        assertThat(call("PUT", "/api/admin/flags/payments", on, session).statusCode()).isEqualTo(200);
    }

    @Test
    void otherSitesGetNoAccess() throws Exception {
        String session = session(signIn("admin@solmare.example", PASSWORD));
        for (String method : new String[] {"GET", "OPTIONS"}) {
            var request = request(method, "/api/trips", null, session).header("Origin", "https://evil.example").header("Access-Control-Request-Method", "POST").build();
            assertThat(http.send(request, HttpResponse.BodyHandlers.ofString()).headers().firstValue("Access-Control-Allow-Origin")).isEmpty();
        }
    }
}
