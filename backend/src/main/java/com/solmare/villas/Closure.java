package com.solmare.villas;

import java.time.LocalDate;
import java.util.UUID;

/** Dates when a villa cannot be booked. It is free again on the end date. */
public record Closure(UUID id, LocalDate start, LocalDate end, String reason) {}
