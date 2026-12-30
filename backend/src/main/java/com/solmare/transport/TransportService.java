package com.solmare.transport;

import com.solmare.audit.AuditLog;
import com.solmare.common.Text;
import com.solmare.common.web.NotFoundException;
import com.solmare.common.web.RuleException;
import com.solmare.flags.FeatureFlags;
import com.solmare.staff.StaffPolicy;
import com.solmare.trips.Trip;
import com.solmare.trips.TripPolicy;
import com.solmare.trips.TripRepository;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class TransportService {
    private final VehicleRepository vehicles;
    private final TransferRepository transfers;
    private final TripRepository trips;
    private final TripPolicy tripPolicy;
    private final StaffPolicy staffPolicy;
    private final FeatureFlags flags;
    private final AuditLog audit;
    private final Clock clock;

    TransportService(VehicleRepository vehicles, TransferRepository transfers, TripRepository trips, TripPolicy tripPolicy, StaffPolicy staffPolicy,
            FeatureFlags flags, AuditLog audit, Clock clock) {
        this.vehicles = vehicles;
        this.transfers = transfers;
        this.trips = trips;
        this.tripPolicy = tripPolicy;
        this.staffPolicy = staffPolicy;
        this.flags = flags;
        this.audit = audit;
        this.clock = clock;
    }

    List<Vehicle> vehicles() {
        flags.require(FeatureFlags.TRANSFERS);
        return vehicles.findAll();
    }

    @Transactional
    Vehicle saveVehicle(UUID id, TransportController.VehicleInput in) {
        staffPolicy.requireOffice();
        flags.require(FeatureFlags.TRANSFERS);
        var before = id == null ? null : vehicles.lock(id).orElseThrow(NotFoundException::new);
        var vehicle = new Vehicle(id == null ? UUID.randomUUID() : id, in.name().strip(), in.type(), in.plate().strip(), in.seats(), in.inService());
        if (vehicles.plateTaken(vehicle.plate(), vehicle.id())) throw new RuleException("plate", "Another vehicle already has this plate.");
        if (transfers.needsMoreSeats(vehicle.id(), vehicle.seats(), LocalDate.now(clock))) throw new RuleException("seats", "A coming transfer needs more seats. Change its vehicle first.");
        if (!vehicle.inService() && transfers.hasComing(vehicle.id(), LocalDate.now(clock)))
            throw new RuleException("This vehicle has coming transfers. Give them another vehicle first.");
        vehicles.save(vehicle);
        audit.record(before == null ? "Created" : "Updated", "Vehicle " + vehicle.name(), before == null ? "" : new Text.Changes()
                .add("Name", before.name(), vehicle.name()).add("Type", before.type(), vehicle.type()).add("Plate", before.plate(), vehicle.plate())
                .add("Seats", before.seats(), vehicle.seats()).add("In service", before.inService() ? "yes" : "no", vehicle.inService() ? "yes" : "no").toString());
        return vehicle;
    }

    List<Transfer> transfers(UUID tripId) {
        flags.require(FeatureFlags.TRANSFERS);
        return tripId == null ? transfers.current(LocalDate.now(clock)) : transfers.ofTrip(tripId);
    }

    @Transactional
    Transfer saveTransfer(UUID id, TransportController.TransferInput in) {
        flags.require(FeatureFlags.TRANSFERS);
        // Moving a transfer to another trip needs access to both trips.
        if (id != null) tripPolicy.requireEdit(tripOf(transfers.find(id).orElseThrow(NotFoundException::new)));
        var trip = trips.lock(in.tripId()).orElseThrow(() -> new RuleException("tripId", "Choose the trip."));
        tripPolicy.requireEdit(trip);
        if (!trip.status().isOpen()) throw new RuleException("tripId", "This trip is " + trip.status().label() + ".");
        if (!in.until().isAfter(in.from())) throw new RuleException("until", "The end must be after the start.");
        if (in.date().isBefore(trip.start()) || in.date().isAfter(trip.end()))
            throw new RuleException("date", "Choose a day during the trip, " + Text.dates(trip.start(), trip.end()) + ".");
        var vehicle = vehicles.lock(in.vehicleId()).orElseThrow(() -> new RuleException("vehicleId", "Choose a vehicle."));
        if (!vehicle.inService()) throw new RuleException("vehicleId", vehicle.name() + " is off the road.");
        if (vehicle.seats() < trip.partySize())
            throw new RuleException("vehicleId", vehicle.name() + " has " + vehicle.seats() + " seats, but the party is " + trip.partySize() + ".");
        UUID key = id == null ? UUID.randomUUID() : id;
        transfers.findClash(vehicle.id(), in.date(), in.from(), in.until(), key).ifPresent(clash -> {
            throw new RuleException("vehicleId", vehicle.name() + " is already booked " + clash.from() + " to " + clash.until() + " that day.");
        });
        transfers.save(key, in);
        audit.record(id == null ? "Created" : "Updated", "Transfer for " + trip.ref(), vehicle.name() + ", " + in.date() + " " + in.from());
        return transfers.find(key).orElseThrow();
    }

    @Transactional
    void removeTransfer(UUID id) {
        flags.require(FeatureFlags.TRANSFERS);
        var transfer = transfers.find(id).orElseThrow(NotFoundException::new);
        tripPolicy.requireEdit(tripOf(transfer));
        transfers.remove(id);
        audit.record("Removed", "Transfer for " + transfer.tripRef(), transfer.vehicleName() + ", " + transfer.date() + " " + transfer.from());
    }

    private Trip tripOf(Transfer transfer) {
        return trips.find(transfer.tripId()).orElseThrow(NotFoundException::new);
    }
}
