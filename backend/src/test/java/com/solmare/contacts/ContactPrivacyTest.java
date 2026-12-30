package com.solmare.contacts;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.solmare.ApiTest;
import com.solmare.common.security.FieldCipher;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class ContactPrivacyTest extends ApiTest {
    @Autowired private FieldCipher cipher;

    private static final String EDIT = """
            {"name":"Changed","kind":"GUEST","email":"changed@guest.example","phone":"+00 555 0199","country":"Japan",
             "preferences":["Quiet table"," ","Quiet table"],"notes":"New note","idDocument":%s,"homeAddress":null}""";

    @Test
    void conciergeNeverReceivesPrivateFields() throws Exception {
        read(CONCIERGE, "/api/contacts?kind=GUEST").andExpect(jsonPath("$[*].idDocument", everyItem(nullValue()))).andExpect(content().string(not(containsString("SAMPLE-C"))))
                .andExpect(content().string(not(containsString("Example Street"))));
        read(CONCIERGE, "/api/contacts/" + contact("Haruto Tanabe")).andExpect(jsonPath("$.homeAddress").value(nullValue()));
        read(OPERATIONS, "/api/contacts/" + contact("Haruto Tanabe")).andExpect(jsonPath("$.idDocument").value("SAMPLE-C4"));
    }

    @Test
    void conciergeChangesOnlyPreferencesAndNotes() throws Exception {
        var id = contact("Haruto Tanabe");
        send(CONCIERGE, "PUT", "/api/contacts/" + id, EDIT.formatted("\"STOLEN\"")).andExpect(status().isOk());
        read(ADMIN, "/api/contacts/" + id).andExpect(jsonPath("$.name").value("Haruto Tanabe")).andExpect(jsonPath("$.idDocument").value("SAMPLE-C4"))
                .andExpect(jsonPath("$.notes").value("New note")).andExpect(jsonPath("$.preferences.length()").value(1));
    }

    @Test
    void aFieldThatWasNotSentKeepsItsValue() throws Exception {
        send(ADMIN, "PUT", "/api/contacts/" + contact("Haruto Tanabe"), EDIT.formatted("\"NEW-1\"")).andExpect(jsonPath("$.idDocument").value("NEW-1")).andExpect(jsonPath("$.homeAddress").value("4 Example Street, Japan"));
    }

    @Test
    void privateFieldsAreUnreadableInTheDatabase() {
        String stored = db.sql("select id_document_encrypted from contacts where name = 'Haruto Tanabe'").query(String.class).single();
        assertThat(stored).startsWith("v1:").doesNotContain("SAMPLE");
        String id = contact("Haruto Tanabe").toString();
        assertThat(cipher.decrypt(stored, id + ":id_document")).isEqualTo("SAMPLE-C4");
        // Moved to another record, it does not open.
        assertThatThrownBy(() -> cipher.decrypt(stored, "other:id_document")).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void theAuditLogNamesChangesWithoutPersonalValues() throws Exception {
        send(ADMIN, "PUT", "/api/contacts/" + contact("Haruto Tanabe"), EDIT.formatted("\"NEW-1\""));
        read(ADMIN, "/api/admin/audit").andExpect(jsonPath("$[0].detail", containsString("ID document changed"))).andExpect(content().string(not(containsString("NEW-1"))))
                .andExpect(content().string(not(containsString("changed@guest.example"))));
    }

    @Test
    void refusesADuplicateEmailAndKeepsOwnersWithVillas() throws Exception {
        send(ADMIN, "POST", "/api/contacts", EDIT.formatted("null").replace("changed@", "JONAS.RASK@")).andExpect(status().isUnprocessableContent()).andExpect(jsonPath("$.field").value("email"));
        send(ADMIN, "PUT", "/api/contacts/" + contact("Giulia Santoremo"), EDIT.formatted("null")).andExpect(jsonPath("$.field").value("kind"));
    }
}
