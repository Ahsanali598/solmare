package com.solmare.staff;

import java.util.UUID;

/** The signed-in person, as the browser and the policies see them. */
public record StaffMember(UUID id, String name, String email, Role role) {
    /** Admin and Operations run the office. Concierge staff work on their own trips. */
    public boolean isOffice() {
        return role != Role.CONCIERGE;
    }

    public boolean isAdmin() {
        return role == Role.ADMIN;
    }
}
