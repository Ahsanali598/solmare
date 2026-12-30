package com.solmare.villas;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.solmare.ApiTest;
import org.junit.jupiter.api.Test;

class VillaRulesTest extends ApiTest {
    @Test
    void freeVillasLeaveOutBookedClosedAndSmallOnes() throws Exception {
        String path = "/api/villas/free?start=%s&end=%s&guests=%d";
        read(CONCIERGE, path.formatted(day(12), day(14), 2)).andExpect(status().isOk()).andExpect(jsonPath("$[*].name", not(hasItem("Corte Antica"))))
                .andExpect(jsonPath("$[*].name", not(hasItem("Villa Miramare")))).andExpect(jsonPath("$[*].name", hasItem("Villa Oleandra")));
        read(CONCIERGE, path.formatted(day(60), day(64), 11)).andExpect(jsonPath("$", hasSize(1))).andExpect(jsonPath("$[0].name").value("Villa Tramonto"));
    }

    @Test
    void closingDatesRespectsBookingsAndReopeningWorks() throws Exception {
        String path = "/api/villas/" + villa("Villa Oleandra") + "/closures";
        send(ADMIN, "POST", path, "{\"start\":\"%s\",\"end\":\"%s\",\"reason\":\"Repairs\"}".formatted(day(3), day(5))).andExpect(jsonPath("$.message", containsString("SM-2058")));
        send(ADMIN, "POST", path, "{\"start\":\"%s\",\"end\":\"%s\",\"reason\":\"Repairs\"}".formatted(day(30), day(32))).andExpect(jsonPath("$.blocks", hasSize(1)));
        var id = id("select id from villa_closures where reason = 'Repairs'");
        send(ADMIN, "DELETE", path + "/" + id, null).andExpect(jsonPath("$.blocks", hasSize(0)));
    }

    @Test
    void keepsPhotosAndAmenitiesInOrderWhenEdited() throws Exception {
        String json = """
                {"name":"Corte Antica","place":"Mallorca","address":"Carrer Antic","latitude":39.77,"longitude":2.71,"description":"","bedrooms":3,"bathrooms":3,"maxGuests":6,
                 "nightlyCents":80000,"ownerId":"%s","amenities":["Garden","Courtyard","garden"]}""";
        send(ADMIN, "PUT", "/api/villas/" + villa("Corte Antica"), json.formatted(contact("Celeste Aubrigny"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.photo").value("stone-courtyard")).andExpect(jsonPath("$.gallery", hasSize(3))).andExpect(jsonPath("$.amenities[0]").value("Garden")).andExpect(jsonPath("$.amenities", hasSize(2)));
        send(ADMIN, "PUT", "/api/villas/" + villa("Corte Antica"), json.formatted(contact("Jonas Rask"))).andExpect(jsonPath("$.field").value("ownerId"));
    }

    @Test
    void theDashboardMatchesToday() throws Exception {
        read(CONCIERGE, "/api/dashboard").andExpect(jsonPath("$.arrivals", hasSize(3))).andExpect(jsonPath("$.departures", hasSize(2))).andExpect(jsonPath("$.activeTrips").value(6))
                .andExpect(jsonPath("$.arrivals[1].villa.name").value("Villa Oleandra")).andExpect(jsonPath("$.arrivals[1].transfer").value("Teal minibus, 15:20"))
                .andExpect(jsonPath("$.week", hasSize(8))).andExpect(jsonPath("$.week[0].booked", hasSize(7))).andExpect(jsonPath("$.tasks", hasSize(5)));
    }
}
