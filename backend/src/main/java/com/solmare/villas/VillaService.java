package com.solmare.villas;

import com.solmare.audit.AuditLog;
import com.solmare.common.Text;
import com.solmare.common.web.NotFoundException;
import com.solmare.common.web.RuleException;
import com.solmare.contacts.Contact;
import com.solmare.contacts.ContactRepository;
import com.solmare.staff.StaffPolicy;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class VillaService {
    /** Shown until the villa has its own photos. */
    private static final List<String> DEFAULT_GALLERY = List.of("tuscan-dusk");
    private final VillaRepository villas;
    private final ContactRepository contacts;
    private final Availability availability;
    private final StaffPolicy policy;
    private final AuditLog audit;

    VillaService(VillaRepository villas, ContactRepository contacts, Availability availability, StaffPolicy policy, AuditLog audit) {
        this.villas = villas;
        this.contacts = contacts;
        this.availability = availability;
        this.policy = policy;
        this.audit = audit;
    }

    List<Villa> list() {
        return villas.findAll();
    }

    Villa get(UUID id) {
        return villas.find(id).orElseThrow(NotFoundException::new);
    }

    List<Villa> free(LocalDate start, LocalDate end, int guests) {
        Availability.requireDates(start, end);
        return villas.findFree(start, end, guests);
    }

    @Transactional
    Villa save(UUID id, VillaController.Input in) {
        policy.requireOffice();
        var before = id == null ? null : villas.lock(id).orElseThrow(NotFoundException::new);
        contacts.find(in.ownerId()).filter(Contact::isOwner).orElseThrow(() -> new RuleException("ownerId", "Choose a contact who is an owner."));
        var gallery = before == null ? DEFAULT_GALLERY : before.gallery();
        var villa = new Villa(id == null ? UUID.randomUUID() : id, in.name().strip(), in.place().strip(), gallery.getFirst(), in.address().strip(), in.latitude(), in.longitude(),
                in.description().strip(), in.bedrooms(), in.bathrooms(), in.maxGuests(), in.nightlyCents(), in.ownerId(), null, Text.tidy(in.amenities()), gallery, List.of());
        villas.save(villa);
        audit.record(before == null ? "Created" : "Updated", "Villa " + villa.name(), before == null ? "" : new Text.Changes()
                .add("Name", before.name(), villa.name()).add("Place", before.place(), villa.place()).hidden("Address", before.address(), villa.address())
                .add("Sleeps", before.maxGuests(), villa.maxGuests()).add("Nightly rate", Text.euros(before.nightlyCents()), Text.euros(villa.nightlyCents()))
                .add("Bedrooms", before.bedrooms(), villa.bedrooms()).add("Bathrooms", before.bathrooms(), villa.bathrooms())
                .hidden("Owner", before.ownerId(), villa.ownerId()).hidden("Description", before.description(), villa.description())
                .hidden("Amenities", before.amenities(), villa.amenities()).toString());
        return get(villa.id());
    }

    @Transactional
    Villa close(UUID id, VillaController.ClosureInput in) {
        policy.requireOffice();
        Availability.requireDates(in.start(), in.end());
        var villa = villas.lock(id).orElseThrow(NotFoundException::new);
        availability.requireFree(villa, in.start(), in.end(), null);
        villas.addClosure(id, new Closure(UUID.randomUUID(), in.start(), in.end(), in.reason().strip()));
        audit.record("Closed dates", "Villa " + villa.name(), Text.dates(in.start(), in.end()) + ", " + in.reason().strip());
        return get(id);
    }

    @Transactional
    Villa reopen(UUID id, UUID closureId) {
        policy.requireOffice();
        if (!villas.removeClosure(id, closureId)) throw new NotFoundException();
        var villa = get(id);
        audit.record("Reopened dates", "Villa " + villa.name());
        return villa;
    }
}
