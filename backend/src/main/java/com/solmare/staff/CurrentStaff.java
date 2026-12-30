package com.solmare.staff;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

/** Gives services the signed-in person. */
@Component
public class CurrentStaff {
    public StaffMember get() {
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof StaffMember staff) return staff;
        throw new AccessDeniedException("Not signed in");
    }
}
