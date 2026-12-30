package com.solmare.finance;

import java.util.UUID;

/** amount is hundredths: 1000 means 10% for PERCENT, and €10.00 for the other kinds. */
public record FeeRule(UUID id, String name, FeeKind kind, long amount, boolean active) {}
