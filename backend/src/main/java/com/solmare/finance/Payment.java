package com.solmare.finance;

import java.time.OffsetDateTime;
import java.util.UUID;

public record Payment(UUID id, UUID tripId, String tripRef, String guestName, long cents, Status status, String reference, OffsetDateTime at, String by) {
    public enum Status { SUCCEEDED, DECLINED, REFUNDED }
}
