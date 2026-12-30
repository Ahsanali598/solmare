package com.solmare.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.solmare.ApiTest;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.assertj.core.api.SoftAssertions;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.dao.DataAccessException;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

/** Every endpoint against every role. A new endpoint fails the build until its access is written down here. */
class AccessTest extends ApiTest {
    private static final List<String> EVERYONE = List.of(ADMIN, OPERATIONS, CONCIERGE);
    private static final List<String> OFFICE = List.of(ADMIN, OPERATIONS);
    private static final List<String> ADMINS = List.of(ADMIN);

    private record Rule(String method, String pattern, String path, String json, List<String> allowed) {}

    @Autowired @Qualifier("requestMappingHandlerMapping") private RequestMappingHandlerMapping mappings;

    private Rule rule(String method, String pattern, Object id, String query, String json, List<String> allowed) {
        return new Rule(method, pattern, pattern.replaceAll("\\{[^}]+}", String.valueOf(id)) + query, json, allowed);
    }

    private List<Rule> rules() {
        UUID none = UUID.randomUUID();
        String dates = "start=%s&end=%s".formatted(day(40), day(42));
        String villa = """
                {"name":"New","place":"Here","address":"There","latitude":1,"longitude":1,"description":"","bedrooms":1,"bathrooms":1,"maxGuests":2,"nightlyCents":100,"ownerId":"%s","amenities":[]}"""
                .formatted(contact("Giulia Santoremo"));
        String person = """
                {"name":"New","kind":"GUEST","email":"new@guest.example","phone":"+00 555 0198","country":"Here","preferences":[],"notes":"","idDocument":"","homeAddress":""}""";
        String vehicle = "{\"name\":\"New\",\"type\":\"Car\",\"plate\":\"NEW 1\",\"seats\":4,\"inService\":true}";
        String fee = "{\"name\":\"New\",\"kind\":\"PER_STAY\",\"amount\":100,\"active\":false}";
        String account = "{\"name\":\"New\",\"email\":\"new@solmare.example\",\"role\":\"CONCIERGE\",\"active\":true}";
        return List.of(
                rule("GET", "/api/dashboard", none, "", null, EVERYONE),
                rule("GET", "/api/tasks", none, "", null, EVERYONE),
                rule("POST", "/api/tasks", none, "", "{\"title\":\"New\",\"detail\":\"\",\"due\":\"10:00\",\"urgent\":false}", EVERYONE),
                rule("PUT", "/api/tasks/{id}/done", none, "", "{\"done\":true}", EVERYONE),
                rule("GET", "/api/trips", none, "", null, EVERYONE),
                rule("GET", "/api/trips/between", none, "?" + dates, null, EVERYONE),
                rule("GET", "/api/trips/{id}", trip(2058), "", null, EVERYONE),
                rule("GET", "/api/quote", none, "?partySize=2&villaId=" + villa("Corte Antica") + "&" + dates, null, EVERYONE),
                rule("POST", "/api/trips", none, "", tripJson("Corte Antica", 40, 42, 2), OFFICE),
                // SM-2058 belongs to another concierge.
                rule("PUT", "/api/trips/{id}", trip(2058), "", tripJson("Villa Oleandra", 0, 7, 8).replace(staff(CONCIERGE).toString(), staff("pavel").toString()), OFFICE),
                rule("POST", "/api/trips/{id}/status", trip(2058), "", "{\"status\":\"IN_HOUSE\"}", OFFICE),
                rule("GET", "/api/contacts/{guestId}/trips", none, "", null, EVERYONE),
                rule("GET", "/api/villas", none, "", null, EVERYONE),
                rule("GET", "/api/villas/free", none, "?guests=2&" + dates, null, EVERYONE),
                rule("GET", "/api/villas/{id}", villa("Corte Antica"), "", null, EVERYONE),
                rule("POST", "/api/villas", none, "", villa, OFFICE),
                rule("PUT", "/api/villas/{id}", villa("Corte Antica"), "", villa, OFFICE),
                rule("POST", "/api/villas/{id}/closures", villa("Corte Antica"), "", "{\"start\":\"%s\",\"end\":\"%s\",\"reason\":\"x\"}".formatted(day(50), day(52)), OFFICE),
                rule("DELETE", "/api/villas/{id}/closures/{closureId}", none, "", null, OFFICE),
                rule("GET", "/api/contacts", none, "?kind=GUEST", null, EVERYONE),
                rule("GET", "/api/contacts/{id}", contact("Jonas Rask"), "", null, EVERYONE),
                rule("POST", "/api/contacts", none, "", person, OFFICE),
                rule("PUT", "/api/contacts/{id}", contact("Jonas Rask"), "", person, EVERYONE),
                rule("GET", "/api/vehicles", none, "", null, EVERYONE),
                rule("POST", "/api/vehicles", none, "", vehicle, OFFICE),
                rule("PUT", "/api/vehicles/{id}", vehicle(4), "", vehicle.replace("NEW 1", "NEW 2"), OFFICE),
                rule("GET", "/api/transfers", none, "", null, EVERYONE),
                rule("POST", "/api/transfers", none, "", transferJson(2058, 2, 3, "09:00", "10:00"), OFFICE),
                rule("PUT", "/api/transfers/{id}", id("select id from transfers where trip_id = '" + trip(2058) + "'"), "", transferJson(2058, 2, 4, "09:00", "10:00"), OFFICE),
                rule("DELETE", "/api/transfers/{id}", id("select id from transfers where trip_id = '" + trip(2060) + "'"), "", null, OFFICE),
                rule("GET", "/api/fee-rules", none, "", null, OFFICE),
                rule("POST", "/api/fee-rules", none, "", fee, ADMINS),
                rule("PUT", "/api/fee-rules/{id}", id("select id from fee_rules where name = 'VAT'"), "", fee, ADMINS),
                rule("GET", "/api/payments", none, "", null, OFFICE),
                rule("POST", "/api/payments", none, "", "{\"tripId\":\"%s\",\"cents\":100,\"outcome\":\"APPROVE\"}".formatted(trip(2058)), OFFICE),
                rule("POST", "/api/payments/{id}/refund", id("select id from payments where reference = 'TEST-91BC'"), "", null, OFFICE),
                rule("GET", "/api/concierges", none, "", null, EVERYONE),
                rule("GET", "/api/flags", none, "", null, EVERYONE),
                rule("GET", "/api/admin/staff", none, "", null, ADMINS),
                rule("POST", "/api/admin/staff", none, "", account, ADMINS),
                rule("PUT", "/api/admin/staff/{id}", staff("lidia"), "", account.replace("new@", "newer@"), ADMINS),
                rule("POST", "/api/admin/staff/{id}/password-link", staff("lidia"), "", null, ADMINS),
                rule("PUT", "/api/admin/flags/{key}", "villa-map", "", "{\"on\":true}", ADMINS),
                rule("GET", "/api/admin/audit", none, "", null, ADMINS),
                rule("GET", "/api/admin/crm", none, "", null, ADMINS),
                rule("POST", "/api/admin/crm", none, "", null, ADMINS));
    }

    @Test
    void everyRoleGetsExactlyItsOwnAccess() throws Exception {
        var soft = new SoftAssertions();
        for (Rule rule : rules()) {
            soft.assertThat(send(null, rule.method, rule.path, rule.json).andReturn().getResponse().getStatus()).as("%s %s without sign-in", rule.method, rule.pattern).isEqualTo(401);
            // Refused roles go first, so that an allowed change cannot hide a missing check.
            for (String who : List.of(CONCIERGE, OPERATIONS, ADMIN)) {
                int answer = send(who, rule.method, rule.path, rule.json).andReturn().getResponse().getStatus();
                if (rule.allowed.contains(who)) soft.assertThat(answer).as("%s %s as %s", rule.method, rule.pattern, who).isNotIn(400, 401, 403, 405, 500);
                else soft.assertThat(answer).as("%s %s as %s", rule.method, rule.pattern, who).isEqualTo(403);
            }
        }
        soft.assertAll();
    }

    @Test
    void noEndpointIsMissingFromTheList() {
        var known = rules().stream().map(r -> r.method + " " + r.pattern).collect(Collectors.toSet());
        known.addAll(List.of("GET /api/session", "POST /api/session", "DELETE /api/session", "POST /api/password", "GET /api/sign-up", "POST /api/sign-up", "POST /api/sign-up/confirm"));
        var actual = mappings.getHandlerMethods().keySet().stream()
                .flatMap(m -> m.getPathPatternsCondition().getPatternValues().stream().filter(p -> p.startsWith("/api"))
                        .flatMap(p -> m.getMethodsCondition().getMethods().stream().map(method -> method + " " + p)))
                .collect(Collectors.toSet());
        assertThat(actual).isEqualTo(known);
    }

    @Test
    void healthIsPublicAndUnknownAddressesArePrivate() throws Exception {
        read(null, "/api/health").andExpect(status().isOk()).andExpect(header().string("X-Frame-Options", "DENY")).andExpect(jsonPath("$.components").doesNotExist());
        read(null, "/api/env").andExpect(status().isUnauthorized());
        read(null, "/api/anything").andExpect(status().isUnauthorized());
        read(ADMIN, "/api/anything").andExpect(status().isNotFound());
        read(ADMIN, "/api/trips/" + UUID.randomUUID()).andExpect(status().isNotFound());
    }

    @Test
    void adminsCannotRemoveTheirOwnAccess() throws Exception {
        send(ADMIN, "PUT", "/api/admin/staff/" + staff("admin"), "{\"name\":\"Marta\",\"email\":\"admin@solmare.example\",\"role\":\"CONCIERGE\",\"active\":true}")
                .andExpect(status().isUnprocessableContent()).andExpect(jsonPath("$.field").value("role"));
    }

    @Test
    void changesAreRecordedAndTheRecordCannotBeAltered() throws Exception {
        send(ADMIN, "PUT", "/api/admin/flags/villa-map", "{\"on\":false}");
        read(ADMIN, "/api/admin/audit?search=villa map").andExpect(jsonPath("$[0].who").value("Marta Velloni")).andExpect(jsonPath("$[0].action").value("Turned off"));
        org.junit.jupiter.api.Assertions.assertThrows(DataAccessException.class, () -> db.sql("delete from audit_log").update());
    }

    @Test
    void crmFailuresAreLoggedAndTriedAgain() throws Exception {
        crmDown = true;
        try {
            send(ADMIN, "POST", "/api/admin/crm", null).andExpect(jsonPath("$[0].result").value("FAILED"));
        } finally {
            crmDown = false;
        }
        send(ADMIN, "POST", "/api/admin/crm", null).andExpect(jsonPath("$[0].result").value("SYNCED"));
        int before = db.sql("select count(*) from crm_sync_log").query(Integer.class).single();
        send(ADMIN, "POST", "/api/admin/crm", null);
        assertThat(db.sql("select count(*) from crm_sync_log").query(Integer.class).single()).as("unchanged contacts are not sent again").isEqualTo(before);
    }

    @Test
    void everyTableHasRowLevelSecurity() {
        Map<String, Object> open = db.sql("select coalesce(string_agg(tablename, ', '), '') as open from pg_tables where schemaname = 'solmare' and not rowsecurity and tablename <> 'flyway_schema_history'").query().singleRow();
        assertThat(open.get("open")).isEqualTo("");
    }
}
