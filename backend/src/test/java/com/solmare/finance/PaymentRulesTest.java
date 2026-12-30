package com.solmare.finance;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.solmare.ApiTest;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

class PaymentRulesTest extends ApiTest {
    private ResultActions pay(int trip, long cents, String outcome) throws Exception {
        return send(OPERATIONS, "POST", "/api/payments", "{\"tripId\":\"%s\",\"cents\":%d,\"outcome\":\"%s\"}".formatted(trip(trip), cents, outcome));
    }

    @Test
    void takesNoMoreThanIsOwed() throws Exception {
        // SM-2058 costs 7,966.00 and 2,500.00 is paid.
        pay(2058, 546601, "APPROVE").andExpect(status().isUnprocessableContent()).andExpect(jsonPath("$.field").value("amount"));
        pay(2058, 0, "APPROVE").andExpect(status().isUnprocessableContent());
        pay(2058, -500, "APPROVE").andExpect(status().isUnprocessableContent());
        pay(2058, 546600, "APPROVE").andExpect(status().isOk()).andExpect(jsonPath("$.status").value("SUCCEEDED"));
        pay(2058, 1, "APPROVE").andExpect(status().isUnprocessableContent());
        pay(2064, 100, "APPROVE").andExpect(status().isUnprocessableContent());
    }

    @Test
    void aDeclinedPaymentDoesNotCount() throws Exception {
        pay(2058, 1000, "DECLINE").andExpect(jsonPath("$.status").value("DECLINED"));
        read(ADMIN, "/api/trips/" + trip(2058)).andExpect(jsonPath("$.paidCents").value(250000));
    }

    @Test
    void aPaymentIsRefundedOnce() throws Exception {
        var id = id("select id from payments where reference = 'TEST-91BC'");
        send(OPERATIONS, "POST", "/api/payments/" + id + "/refund", null).andExpect(jsonPath("$.status").value("REFUNDED"));
        send(OPERATIONS, "POST", "/api/payments/" + id + "/refund", null).andExpect(status().isUnprocessableContent());
        read(ADMIN, "/api/trips/" + trip(2058)).andExpect(jsonPath("$.paidCents").value(0));
    }

    @Test
    void refusesAPercentageOverOneHundred() throws Exception {
        send(ADMIN, "POST", "/api/fee-rules", "{\"name\":\"Too much\",\"kind\":\"PERCENT\",\"amount\":10001,\"active\":true}").andExpect(jsonPath("$.field").value("amount"));
    }
}
