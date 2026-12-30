package com.solmare.crm;

import java.util.UUID;

/** The outside system that also keeps contacts. A real one can replace the mock without other changes. */
public interface CrmClient {
    /** What leaves the app. ID documents, home addresses and notes are never included. */
    record CrmContact(UUID id, String name, String email, String phone, String country) {}

    class CrmUnavailable extends RuntimeException {}

    /** Throws CrmUnavailable when the CRM does not accept the contact. */
    void push(CrmContact contact);
}
