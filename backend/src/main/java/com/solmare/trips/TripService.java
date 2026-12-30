package com.solmare.trips;

import com.solmare.audit.AuditLog;
import com.solmare.common.Text;
import com.solmare.common.web.NotFoundException;
import com.solmare.common.web.RuleException;
import com.solmare.contacts.Contact;
import com.solmare.contacts.ContactRepository;
import com.solmare.finance.FeeCalculator;
import com.solmare.finance.FeeRules;
import com.solmare.finance.Quote;
import com.solmare.notifications.Notifier;
import com.solmare.staff.CurrentStaff;
import com.solmare.staff.Role;
import com.solmare.staff.StaffPolicy;
import com.solmare.staff.StaffRepository;
import com.solmare.transport.TransferRepository;
import com.solmare.villas.Availability;
import com.solmare.villas.Villa;
import com.solmare.villas.VillaRepository;
import java.time.Clock;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class TripService {
    private static final int PAGE_SIZE = 10;
    private final TripRepository trips;
    private final VillaRepository villas;
    private final Availability availability;
    private final ContactRepository contacts;
    private final StaffRepository staff;
    private final TransferRepository transfers;
    private final FeeRules feeRules;
    private final FeeCalculator calculator;
    private final TripPolicy policy;
    private final StaffPolicy staffPolicy;
    private final CurrentStaff current;
    private final AuditLog audit;
    private final Notifier notifier;
    private final Clock clock;

    TripService(TripRepository trips, VillaRepository villas, Availability availability, ContactRepository contacts, StaffRepository staff, TransferRepository transfers,
            FeeRules feeRules, FeeCalculator calculator, TripPolicy policy, StaffPolicy staffPolicy, CurrentStaff current, AuditLog audit, Notifier notifier, Clock clock) {
        this.trips = trips;
        this.villas = villas;
        this.availability = availability;
        this.contacts = contacts;
        this.staff = staff;
        this.transfers = transfers;
        this.feeRules = feeRules;
        this.calculator = calculator;
        this.policy = policy;
        this.staffPolicy = staffPolicy;
        this.current = current;
        this.audit = audit;
        this.notifier = notifier;
        this.clock = clock;
    }

    TripController.Page search(String words, String status, String villaId, int page) {
        return new TripController.Page(trips.search(words.strip(), status, villaId, (page - 1) * PAGE_SIZE, PAGE_SIZE), trips.count(words.strip(), status, villaId), PAGE_SIZE);
    }

    List<Trip> between(LocalDate start, LocalDate end) {
        Availability.requireDates(start, end);
        return trips.between(start, end);
    }

    List<Trip> ofGuest(UUID guestId) {
        return trips.ofGuest(guestId);
    }

    Trip get(UUID id) {
        return trips.find(id).orElseThrow(NotFoundException::new);
    }

    Quote quote(UUID villaId, LocalDate start, LocalDate end, int guests) {
        Availability.requireDates(start, end);
        return price(villas.find(villaId).orElseThrow(NotFoundException::new), start, end, guests);
    }

    @Transactional
    Trip create(TripController.Input in) {
        staffPolicy.requireOffice();
        if (in.start().isBefore(LocalDate.now(clock))) throw new RuleException("start", "The arrival can’t be in the past.");
        var villa = checked(in, null);
        UUID id = UUID.randomUUID();
        trips.insert(id, in);
        trips.saveQuote(id, price(villa, in.start(), in.end(), in.partySize()));
        trips.addStep(id, TripStatus.ENQUIRY, current.get().id(), null);
        var trip = get(id);
        audit.record("Created", "Trip " + trip.ref(), villa.name());
        return trip;
    }

    @Transactional
    Trip update(UUID id, TripController.Input in) {
        var before = trips.lock(id).orElseThrow(NotFoundException::new);
        policy.requireEdit(before);
        policy.requireAssign(before, in.conciergeId());
        if (!before.status().isOpen()) throw new RuleException("A " + before.status().label() + " trip can’t be changed.");
        var villa = checked(in, before);
        var booked = transfers.ofTrip(id);
        if (booked.stream().anyMatch(r -> r.date().isBefore(in.start()) || r.date().isAfter(in.end())))
            throw new RuleException("start", "A transfer falls outside the new dates. Move or remove it first.");
        if (booked.stream().anyMatch(r -> transfers.seats(r.vehicleId()) < in.partySize()))
            throw new RuleException("partySize", "A booked transfer has too few seats for this party. Change its vehicle first.");
        // An unchanged stay keeps the price the guest was given, even if the fee rules have changed since.
        boolean sameStay = before.villa().id().equals(in.villaId()) && before.start().equals(in.start()) && before.end().equals(in.end()) && before.partySize() == in.partySize();
        if (!sameStay) {
            var quote = price(villa, in.start(), in.end(), in.partySize());
            if (quote.totalCents() < before.paidCents())
                throw new RuleException("end", "The new price is " + Text.euros(quote.totalCents()) + ", but " + Text.euros(before.paidCents()) + " is already paid. Refund a payment first.");
            trips.saveQuote(id, quote);
        }
        trips.update(id, in);
        var after = get(id);
        audit.record("Updated", "Trip " + after.ref(), new Text.Changes()
                .add("Villa", before.villa().name(), after.villa().name()).hidden("Guest", before.guestId(), after.guestId())
                .add("Concierge", before.conciergeName(), after.conciergeName()).add("Party", before.partySize(), after.partySize())
                .add("Arrival", before.start(), after.start()).add("Departure", before.end(), after.end())
                .add("Arrival time", before.arrives(), after.arrives()).add("Departure time", before.departs(), after.departs())
                .hidden("Notes", before.notes(), after.notes()).toString());
        return after;
    }

    @Transactional
    Trip move(UUID id, TripStatus status, String note) {
        var trip = trips.lock(id).orElseThrow(NotFoundException::new);
        policy.requireEdit(trip);
        if (!trip.status().next().contains(status)) throw new RuleException("A trip can’t go from " + trip.status().label() + " to " + status.label() + ".");
        if (status == TripStatus.IN_HOUSE && trip.start().isAfter(LocalDate.now(clock))) throw new RuleException("Guests can check in from " + trip.start() + ".");
        String reason = note == null || note.isBlank() ? null : note.strip();
        if (status == TripStatus.CANCELLED) {
            if (reason == null) throw new RuleException("reason", "Write a short reason, so the team knows why.");
            // Frees the vehicles along with the villa.
            transfers.removeAllOfTrip(id);
        }
        trips.setStatus(id, status);
        trips.addStep(id, status, current.get().id(), reason);
        audit.record("Changed status", "Trip " + trip.ref(), trip.status().label() + " → " + status.label());
        notifier.tripChanged(trip.conciergeId(), trip.ref(), status.label());
        return get(id);
    }

    /** Locks the villa, then applies every booking rule. before is null for a new trip. */
    private Villa checked(TripController.Input in, Trip before) {
        Availability.requireDates(in.start(), in.end());
        var villa = villas.lock(in.villaId()).orElseThrow(() -> new RuleException("villaId", "Choose a villa."));
        if (in.partySize() > villa.maxGuests()) throw new RuleException("partySize", villa.name() + " sleeps up to " + villa.maxGuests() + " guests.");
        contacts.find(in.guestId()).filter(Contact::isGuest).orElseThrow(() -> new RuleException("guestId", "Choose the lead guest."));
        // A trip may keep someone who has since left. A new choice must be active.
        if (before == null || !before.conciergeId().equals(in.conciergeId()))
            staff.find(in.conciergeId()).filter(s -> s.active() && s.role() == Role.CONCIERGE).orElseThrow(() -> new RuleException("conciergeId", "Choose who looks after this trip."));
        availability.requireFree(villa, in.start(), in.end(), before == null ? null : before.id());
        return villa;
    }

    private Quote price(Villa villa, LocalDate start, LocalDate end, int guests) {
        return calculator.calculate(villa.nightlyCents(), (int) ChronoUnit.DAYS.between(start, end), guests, feeRules.all());
    }
}
