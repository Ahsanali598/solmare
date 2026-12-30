package com.solmare.trips;

import java.util.Set;

public enum TripStatus {
    ENQUIRY, CONFIRMED, IN_HOUSE, COMPLETED, CANCELLED;

    /** The steps allowed from here. A finished or cancelled trip goes nowhere. */
    Set<TripStatus> next() {
        return switch (this) {
            case ENQUIRY -> Set.of(CONFIRMED, CANCELLED);
            case CONFIRMED -> Set.of(IN_HOUSE, CANCELLED);
            case IN_HOUSE -> Set.of(COMPLETED);
            case COMPLETED, CANCELLED -> Set.of();
        };
    }

    public boolean isOpen() {
        return !next().isEmpty();
    }

    public String label() {
        return name().toLowerCase().replace('_', ' ');
    }
}
