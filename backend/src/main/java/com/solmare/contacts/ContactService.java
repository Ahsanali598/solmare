package com.solmare.contacts;

import com.solmare.audit.AuditLog;
import com.solmare.common.Text;
import com.solmare.common.web.NotFoundException;
import com.solmare.common.web.RuleException;
import com.solmare.staff.StaffPolicy;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class ContactService {
    private final ContactRepository contacts;
    private final ContactPolicy policy;
    private final StaffPolicy staffPolicy;
    private final AuditLog audit;

    ContactService(ContactRepository contacts, ContactPolicy policy, StaffPolicy staffPolicy, AuditLog audit) {
        this.contacts = contacts;
        this.policy = policy;
        this.staffPolicy = staffPolicy;
        this.audit = audit;
    }

    List<Contact> search(ContactKind kind, String words) {
        return contacts.search(kind, words).stream().map(this::visible).toList();
    }

    Contact get(UUID id) {
        return visible(contacts.find(id).orElseThrow(NotFoundException::new));
    }

    @Transactional
    Contact create(ContactController.Input input) {
        staffPolicy.requireOffice();
        var contact = fromInput(UUID.randomUUID(), input, null);
        save(contact);
        audit.record("Created", "Contact " + contact.name());
        return visible(contact);
    }

    @Transactional
    Contact update(UUID id, ContactController.Input input) {
        var before = contacts.find(id).orElseThrow(NotFoundException::new);
        // Concierge staff change preferences and notes. Anything else they send is ignored.
        var after = policy.editsEverything() ? fromInput(id, input, before)
                : new Contact(id, before.name(), before.kind(), before.email(), before.phone(), before.country(),
                        Text.tidy(input.preferences()), input.notes().strip(), before.idDocument(), before.homeAddress());
        if (before.isOwner() && !after.isOwner() && contacts.ownsVillas(id)) throw new RuleException("kind", "This person owns a villa. Change the villa’s owner first.");
        if (before.isGuest() && !after.isGuest() && contacts.hasTrips(id)) throw new RuleException("kind", "This person has trips, so they must stay a guest.");
        save(after);
        // Contact details are personal, so the log names the changed fields without their values.
        audit.record("Updated", "Contact " + after.name(), new Text.Changes()
                .hidden("Name", before.name(), after.name()).hidden("Type", before.kind(), after.kind()).hidden("Email", before.email(), after.email())
                .hidden("Phone", before.phone(), after.phone()).hidden("Country", before.country(), after.country())
                .hidden("Preferences", before.preferences(), after.preferences()).hidden("Notes", before.notes(), after.notes())
                .hidden("ID document", before.idDocument(), after.idDocument()).hidden("Home address", before.homeAddress(), after.homeAddress()).toString());
        return visible(after);
    }

    private void save(Contact contact) {
        if (contacts.emailTaken(contact.email(), contact.id())) throw new RuleException("email", "Another contact already uses this email.");
        contacts.save(contact);
    }

    private Contact visible(Contact contact) {
        return policy.seesPrivateFields() ? contact : contact.withoutPrivateFields();
    }

    /** A null private field means "not sent", so it keeps its value. */
    private static Contact fromInput(UUID id, ContactController.Input in, Contact before) {
        return new Contact(id, in.name().strip(), in.kind(), in.email().strip(), in.phone().strip(), in.country().strip(), Text.tidy(in.preferences()), in.notes().strip(),
                in.idDocument() != null ? in.idDocument().strip() : before == null ? "" : before.idDocument(),
                in.homeAddress() != null ? in.homeAddress().strip() : before == null ? "" : before.homeAddress());
    }
}
