package com.solmare.contacts;

import com.solmare.staff.CurrentStaff;
import org.springframework.stereotype.Component;

/** Everyone may read contacts. Private fields, and changes beyond preferences and notes, are for the office. */
@Component
class ContactPolicy {
    private final CurrentStaff current;

    ContactPolicy(CurrentStaff current) {
        this.current = current;
    }

    boolean seesPrivateFields() {
        return current.get().isOffice();
    }

    boolean editsEverything() {
        return current.get().isOffice();
    }
}
