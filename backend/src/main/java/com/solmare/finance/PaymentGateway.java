package com.solmare.finance;

/** Takes and returns money. Only a simulation exists, and no method accepts card details. */
public interface PaymentGateway {
    enum TestOutcome { APPROVE, DECLINE }

    record Result(boolean approved, String reference) {}

    Result charge(long cents, TestOutcome wanted);

    void refund(String reference, long cents);
}
