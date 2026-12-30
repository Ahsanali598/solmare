package com.solmare.trips;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.solmare.ApiTest;
import org.junit.jupiter.api.Test;

class TripRulesTest extends ApiTest {

    private String create(String villa, int start, int end, int party) throws Exception {
        String body = send(OPERATIONS, "POST", "/api/trips", tripJson(villa, start, end, party)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.id");
    }

    private void move(String id, String status, String note, int expected) throws Exception {
        send(OPERATIONS, "POST", "/api/trips/" + id + "/status", "{\"status\":\"%s\",\"note\":\"%s\"}".formatted(status, note)).andExpect(status().is(expected));
    }

    @Test
    void refusesOverlappingStaysAndNamesTheTripInTheWay() throws Exception {
        send(ADMIN, "POST", "/api/trips", tripJson("Villa Oleandra", 2, 5, 2)).andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.field").value("start")).andExpect(jsonPath("$.message", containsString("already booked"))).andExpect(jsonPath("$.message", containsString("SM-2058")));
    }

    @Test
    void allowsArrivalOnAnotherGuestsDepartureDay() throws Exception {
        create("Villa Oleandra", 7, 14, 2);
    }

    @Test
    void refusesClosedDatesBackwardsDatesPastDatesAndLargeParties() throws Exception {
        send(ADMIN, "POST", "/api/trips", tripJson("Corte Antica", 13, 15, 2)).andExpect(jsonPath("$.message", containsString("Boiler replacement")));
        send(ADMIN, "POST", "/api/trips", tripJson("Corte Antica", 40, 40, 2)).andExpect(status().isUnprocessableContent()).andExpect(jsonPath("$.field").value("end"));
        send(ADMIN, "POST", "/api/trips", tripJson("Corte Antica", -3, -1, 2)).andExpect(status().isUnprocessableContent()).andExpect(jsonPath("$.field").value("start"));
        send(ADMIN, "POST", "/api/trips", tripJson("Corte Antica", 40, 42, 7)).andExpect(status().isUnprocessableContent()).andExpect(jsonPath("$.field").value("partySize"));
        send(ADMIN, "POST", "/api/trips", tripJson("Corte Antica", 40, 42, 0)).andExpect(status().isBadRequest()).andExpect(jsonPath("$.field").value("partySize"));
    }

    @Test
    void aTripMayKeepItsOwnDatesWhenEdited() throws Exception {
        String id = create("Corte Antica", 40, 44, 2);
        send(OPERATIONS, "PUT", "/api/trips/" + id, tripJson("Corte Antica", 41, 45, 3)).andExpect(status().isOk()).andExpect(jsonPath("$.partySize").value(3));
    }

    @Test
    void cancellingFreesTheVillaAndNeedsAReason() throws Exception {
        String id = create("Corte Antica", 40, 44, 2);
        move(id, "CANCELLED", " ", 422);
        move(id, "CANCELLED", "Plans changed", 200);
        create("Corte Antica", 40, 44, 2);
    }

    @Test
    void cancellingFreesTheVehicles() throws Exception {
        move(trip(2061).toString(), "CANCELLED", "Plans changed", 200);
        read(ADMIN, "/api/transfers?tripId=" + trip(2061)).andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void statusFollowsTheAllowedSteps() throws Exception {
        String id = create("Corte Antica", 40, 44, 2);
        move(id, "COMPLETED", "", 422);
        move(id, "CONFIRMED", "", 200);
        // Too early to check in.
        move(id, "IN_HOUSE", "", 422);
        move(trip(2058).toString(), "IN_HOUSE", "", 200);
        move(trip(2058).toString(), "COMPLETED", "", 200);
        move(trip(2058).toString(), "CONFIRMED", "", 422);
        send(ADMIN, "PUT", "/api/trips/" + trip(2032), tripJson("Torre Calcara", 60, 64, 2)).andExpect(status().isUnprocessableContent());
    }

    @Test
    void addsTheActiveFeesAndIgnoresAnyPriceTheBrowserSends() throws Exception {
        String json = tripJson("Corte Antica", 40, 45, 2).replace("}", ",\"totalCents\":1,\"status\":\"COMPLETED\"}");
        // 5 x 760.00 + 10% + 2 guests x 5 nights x 2.50 + 280.00
        send(ADMIN, "POST", "/api/trips", json).andExpect(jsonPath("$.quote.totalCents").value(380000 + 38000 + 2500 + 28000)).andExpect(jsonPath("$.status").value("ENQUIRY"));
    }

    @Test
    void aSavedPriceSurvivesRuleChangesUnlessTheStayChanges() throws Exception {
        String id = create("Corte Antica", 40, 45, 2);
        db.sql("update fee_rules set active = false").update();
        send(ADMIN, "PUT", "/api/trips/" + id, tripJson("Corte Antica", 40, 45, 2)).andExpect(jsonPath("$.quote.totalCents").value(448500));
        send(ADMIN, "PUT", "/api/trips/" + id, tripJson("Corte Antica", 40, 44, 2)).andExpect(jsonPath("$.quote.totalCents").value(4 * 76000));
    }

    @Test
    void refusesDatesThatLeaveATransferOutside() throws Exception {
        send(ADMIN, "PUT", "/api/trips/" + trip(2061), tripJson("Corte Antica", 50, 55, 3)).andExpect(status().isUnprocessableContent()).andExpect(jsonPath("$.message", containsString("transfer")));
    }

    @Test
    void refusesAShorterStayThatIsAlreadyPaidFor() throws Exception {
        String id = create("Corte Antica", 40, 45, 2);
        send(ADMIN, "POST", "/api/payments", "{\"tripId\":\"%s\",\"cents\":448500,\"outcome\":\"APPROVE\"}".formatted(id)).andExpect(status().isOk());
        send(ADMIN, "PUT", "/api/trips/" + id, tripJson("Corte Antica", 40, 42, 2)).andExpect(status().isUnprocessableContent()).andExpect(jsonPath("$.message", containsString("Refund")));
    }

    @Test
    void conciergeChangesOnlyTheirOwnTripsAndCannotGiveThemAway() throws Exception {
        send(CONCIERGE, "POST", "/api/trips/" + trip(2058) + "/status", "{\"status\":\"IN_HOUSE\"}").andExpect(status().isForbidden());
        send(CONCIERGE, "POST", "/api/trips/" + trip(2055) + "/status", "{\"status\":\"IN_HOUSE\"}").andExpect(status().isOk());
        String away = tripJson("Torre Calcara", 8, 15, 4).replace(staff(CONCIERGE).toString(), staff("pavel").toString());
        db.sql("update trips set concierge_id = :ines where number = 2066").param("ines", staff(CONCIERGE)).update();
        send(CONCIERGE, "PUT", "/api/trips/" + trip(2066), away).andExpect(status().isUnprocessableContent()).andExpect(jsonPath("$.field").value("conciergeId"));
    }

    @Test
    void searchFiltersPagesAndTreatsSymbolsAsText() throws Exception {
        read(ADMIN, "/api/trips").andExpect(jsonPath("$.total").value(19)).andExpect(jsonPath("$.items", hasSize(10)));
        read(ADMIN, "/api/trips?search=rask&status=CONFIRMED").andExpect(jsonPath("$.items[0].ref").value("SM-2066")).andExpect(jsonPath("$.total").value(1));
        read(ADMIN, "/api/trips?search=%25").andExpect(jsonPath("$.total").value(0));
        read(ADMIN, "/api/trips?search=' or 1=1 --").andExpect(status().isOk()).andExpect(jsonPath("$.total").value(0));
    }

    @Test
    void timesKeepTheShortFormThePagesUse() throws Exception {
        read(ADMIN, "/api/trips/" + trip(2058)).andExpect(jsonPath("$.arrives").value("16:30")).andExpect(jsonPath("$.start").value(day(0).toString()))
                .andExpect(jsonPath("$.history", hasSize(2))).andExpect(jsonPath("$.paidCents").value(250000)).andExpect(jsonPath("$.quote.nights").value(7));
    }
}
