package com.solmare.trips;

import com.solmare.common.web.RuleException;
import com.solmare.staff.CurrentStaff;
import java.util.UUID;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;

/** Everyone may read trips. Concierge staff change only the trips assigned to them. */
@Component
public class TripPolicy {
    private final CurrentStaff current;

    TripPolicy(CurrentStaff current) {
        this.current = current;
    }

    public void requireEdit(Trip trip) {
        var staff = current.get();
        if (!staff.isOffice() && !trip.conciergeId().equals(staff.id())) throw new AccessDeniedException("Not assigned to this trip");
    }

    void requireAssign(Trip before, UUID conciergeId) {
        if (!current.get().isOffice() && !before.conciergeId().equals(conciergeId))
            throw new RuleException("conciergeId", "Only Admin and Operations can give a trip to someone else.");
    }
}
