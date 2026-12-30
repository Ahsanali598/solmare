package com.solmare.finance;

import java.util.Locale;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** Answers the way the person testing asks it to. No money moves. */
@Component
class TestPaymentGateway implements PaymentGateway {

    @Override
    public Result charge(long cents, TestOutcome wanted) {
        return new Result(wanted == TestOutcome.APPROVE, "TEST-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT));
    }

    @Override
    public void refund(String reference, long cents) {
        // Nothing to return in a simulation.
    }
}
