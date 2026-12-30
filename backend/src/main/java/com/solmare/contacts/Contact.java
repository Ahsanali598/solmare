package com.solmare.contacts;

import java.util.List;
import java.util.UUID;

/** idDocument and homeAddress are null when the reader may not see them. */
public record Contact(UUID id, String name, ContactKind kind, String email, String phone, String country,
                      List<String> preferences, String notes, String idDocument, String homeAddress) {
    public boolean isGuest() {
        return kind != ContactKind.OWNER;
    }

    public boolean isOwner() {
        return kind != ContactKind.GUEST;
    }

    Contact withoutPrivateFields() {
        return new Contact(id, name, kind, email, phone, country, preferences, notes, null, null);
    }

    /** Leaves out the private fields, so a stray log line cannot leak them. */
    @Override
    public String toString() {
        return "Contact[" + id + "]";
    }
}
