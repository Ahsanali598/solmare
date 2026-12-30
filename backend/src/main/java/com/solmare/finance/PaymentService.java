package com.solmare.finance;

import com.solmare.audit.AuditLog;
import com.solmare.common.Text;
import com.solmare.common.web.NotFoundException;
import com.solmare.common.web.RuleException;
import com.solmare.flags.FeatureFlags;
import com.solmare.staff.CurrentStaff;
import com.solmare.staff.StaffPolicy;
import com.solmare.trips.TripRepository;
import com.solmare.trips.TripStatus;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class PaymentService {
    private final PaymentRepository payments;
    private final TripRepository trips;
    private final PaymentGateway gateway;
    private final StaffPolicy policy;
    private final CurrentStaff current;
    private final FeatureFlags flags;
    private final AuditLog audit;

    PaymentService(PaymentRepository payments, TripRepository trips, PaymentGateway gateway, StaffPolicy policy, CurrentStaff current, FeatureFlags flags, AuditLog audit) {
        this.payments = payments;
        this.trips = trips;
        this.gateway = gateway;
        this.policy = policy;
        this.current = current;
        this.flags = flags;
        this.audit = audit;
    }

    /** One trip's payments are visible to everyone. The full list is for the office. */
    List<Payment> list(UUID tripId) {
        flags.require(FeatureFlags.PAYMENTS);
        if (tripId == null) policy.requireOffice();
        return tripId == null ? payments.findAll() : payments.ofTrip(tripId);
    }

    @Transactional
    Payment take(UUID tripId, long cents, PaymentGateway.TestOutcome outcome) {
        policy.requireOffice();
        flags.require(FeatureFlags.PAYMENTS);
        // The lock stops two payments at once from taking more than is owed.
        var trip = trips.lock(tripId).orElseThrow(NotFoundException::new);
        if (trip.status() == TripStatus.CANCELLED) throw new RuleException("This trip is cancelled, so nothing is owed.");
        long due = trip.quote().totalCents() - trip.paidCents();
        if (cents < 1 || cents > due) throw new RuleException("amount", due <= 0 ? "This trip is fully paid." : "Enter an amount up to " + Text.euros(due) + ".");
        var result = gateway.charge(cents, outcome);
        UUID id = UUID.randomUUID();
        payments.insert(id, tripId, cents, result.approved() ? Payment.Status.SUCCEEDED : Payment.Status.DECLINED, result.reference(), current.get().id());
        audit.record(result.approved() ? "Took test payment" : "Test payment declined", "Trip " + trip.ref(), Text.euros(cents));
        return payments.find(id).orElseThrow();
    }

    @Transactional
    Payment refund(UUID id) {
        policy.requireOffice();
        flags.require(FeatureFlags.PAYMENTS);
        var payment = payments.find(id).orElseThrow(NotFoundException::new);
        if (!payments.markRefunded(id)) throw new RuleException("Only a paid payment can be refunded.");
        gateway.refund(payment.reference(), payment.cents());
        audit.record("Refunded test payment", "Trip " + payment.tripRef(), Text.euros(payment.cents()));
        return payments.find(id).orElseThrow();
    }
}
