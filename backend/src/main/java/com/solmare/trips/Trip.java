package com.solmare.trips;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.solmare.finance.Quote;
import com.solmare.villas.VillaRef;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record Trip(UUID id, String ref, VillaRef villa, UUID guestId, String guestName, UUID conciergeId, String conciergeName, int partySize,
                   LocalDate start, LocalDate end, @JsonFormat(pattern = "HH:mm") LocalTime arrives, @JsonFormat(pattern = "HH:mm") LocalTime departs,
                   TripStatus status, String notes, Quote quote, long paidCents, List<Step> history) {
    public record Step(TripStatus status, OffsetDateTime at, String by, String note) {}
}
