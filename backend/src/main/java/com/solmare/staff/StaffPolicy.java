package com.solmare.staff;

import com.solmare.common.web.RuleException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;

/** Who may do what outside single records. Record rules live in each feature's own policy. */
@Component
public class StaffPolicy {
    private final CurrentStaff current;

    StaffPolicy(CurrentStaff current) {
        this.current = current;
    }

    public void requireAdmin() {
        if (!current.get().isAdmin()) throw new AccessDeniedException("Admin only");
    }

    public void requireOffice() {
        if (!current.get().isOffice()) throw new AccessDeniedException("Admin and Operations only");
    }

    /** Someone must always be able to reach the admin pages. */
    void requireKeepsOwnAccess(StaffAccount changed) {
        if (changed.id().equals(current.get().id()) && (!changed.active() || changed.role() != Role.ADMIN))
            throw new RuleException("role", "You can’t remove your own admin access.");
    }
}
