package com.solmare.transport;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.solmare.ApiTest;
import org.junit.jupiter.api.Test;

class TransportRulesTest extends ApiTest {
    private void refused(String json, String field, String message) throws Exception {
        send(ADMIN, "POST", "/api/transfers", json).andExpect(status().isUnprocessableContent()).andExpect(jsonPath("$.field").value(field)).andExpect(jsonPath("$.message", containsString(message)));
    }

    @Test
    void refusesAVehicleThatIsAlreadyOutTooSmallOrOffTheRoad() throws Exception {
        refused(transferJson(2061, 1, 1, "15:30", "17:00"), "vehicleId", "already booked 14:45 to 16:00");
        refused(transferJson(2046, 1, 2, "09:00", "10:00"), "vehicleId", "5 seats");
        refused(transferJson(2061, 4, 1, "09:00", "10:00"), "vehicleId", "off the road");
    }

    @Test
    void allowsABookingThatStartsWhenTheLastOneEnds() throws Exception {
        send(ADMIN, "POST", "/api/transfers", transferJson(2061, 1, 1, "16:00", "17:00")).andExpect(status().isOk()).andExpect(jsonPath("$.from").value("16:00")).andExpect(jsonPath("$.tripRef").value("SM-2061"));
    }

    @Test
    void refusesDaysOutsideTheTripAndBackwardsTimes() throws Exception {
        refused(transferJson(2061, 1, 20, "09:00", "10:00"), "date", "during the trip");
        refused(transferJson(2061, 1, 2, "10:00", "09:00"), "until", "after the start");
    }

    @Test
    void conciergeBooksOnlyForTheirOwnTrips() throws Exception {
        send(CONCIERGE, "POST", "/api/transfers", transferJson(2061, 1, 2, "09:00", "10:00")).andExpect(status().isOk());
        send(CONCIERGE, "POST", "/api/transfers", transferJson(2060, 2, 2, "09:00", "10:00")).andExpect(status().isForbidden());
        // Taking over someone else's transfer by pointing it at an own trip.
        var other = id("select r.id from transfers r join trips t on t.id = r.trip_id where t.number = 2060");
        send(CONCIERGE, "PUT", "/api/transfers/" + other, transferJson(2061, 1, 2, "12:00", "13:00")).andExpect(status().isForbidden());
        send(CONCIERGE, "DELETE", "/api/transfers/" + other, null).andExpect(status().isForbidden());
    }

    @Test
    void aVehicleWithComingTransfersStaysUsable() throws Exception {
        String minibus = "{\"name\":\"Teal minibus\",\"type\":\"Minibus\",\"plate\":\"SAMPLE 02\",\"seats\":%d,\"inService\":%b}";
        send(ADMIN, "PUT", "/api/vehicles/" + vehicle(2), minibus.formatted(4, true)).andExpect(jsonPath("$.field").value("seats"));
        send(ADMIN, "PUT", "/api/vehicles/" + vehicle(2), minibus.formatted(8, false)).andExpect(status().isUnprocessableContent());
        send(ADMIN, "POST", "/api/vehicles", minibus.formatted(8, true).replace("SAMPLE 02", "sample 01")).andExpect(jsonPath("$.field").value("plate"));
    }

    @Test
    void aFeatureThatIsTurnedOffStopsOnTheServerToo() throws Exception {
        send(ADMIN, "PUT", "/api/admin/flags/transfers", "{\"on\":false}").andExpect(status().isOk()).andExpect(jsonPath("$[2].on").value(false));
        read(ADMIN, "/api/vehicles").andExpect(status().isUnprocessableContent()).andExpect(jsonPath("$.message", containsString("turned off")));
    }
}
