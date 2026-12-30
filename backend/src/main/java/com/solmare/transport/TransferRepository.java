package com.solmare.transport;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class TransferRepository {
    private static final String SELECT = """
            select r.id, r.trip_id, 'SM-' || t.number as trip_ref, g.name as guest_name, r.vehicle_id, v.name as vehicle_name,
                   r.day as "date", r.leaves as "from", r.until, r.pickup, r.dropoff
            from transfers r join trips t on t.id = r.trip_id join contacts g on g.id = t.guest_id join vehicles v on v.id = r.vehicle_id\s""";
    private static final String ORDER = " order by r.day, r.leaves";
    private final JdbcClient db;

    TransferRepository(JdbcClient db) {
        this.db = db;
    }

    /** From yesterday on, so the working list stays short. */
    List<Transfer> current(LocalDate today) {
        return db.sql(SELECT + "where r.day >= :day" + ORDER).param("day", today.minusDays(1)).query(Transfer.class).list();
    }

    public List<Transfer> ofTrip(UUID tripId) {
        return db.sql(SELECT + "where r.trip_id = :trip" + ORDER).param("trip", tripId).query(Transfer.class).list();
    }

    Optional<Transfer> find(UUID id) {
        return db.sql(SELECT + "where r.id = :id").param("id", id).query(Transfer.class).optional();
    }

    Optional<Transfer> findClash(UUID vehicleId, LocalDate day, LocalTime from, LocalTime until, UUID except) {
        return db.sql(SELECT + "where r.vehicle_id = :vehicle and r.day = :day and r.leaves < :until and r.until > :from and r.id <> :except" + ORDER + " limit 1")
                .param("vehicle", vehicleId).param("day", day).param("from", from).param("until", until).param("except", except).query(Transfer.class).optional();
    }

    public int seats(UUID vehicleId) {
        return db.sql("select seats from vehicles where id = :id").param("id", vehicleId).query(Integer.class).single();
    }

    boolean needsMoreSeats(UUID vehicleId, int seats, LocalDate today) {
        return db.sql("select exists (select 1 from transfers r join trips t on t.id = r.trip_id where r.vehicle_id = :id and r.day >= :day and t.party_size > :seats)")
                .param("id", vehicleId).param("day", today).param("seats", seats).query(Boolean.class).single();
    }

    boolean hasComing(UUID vehicleId, LocalDate today) {
        return db.sql("select exists (select 1 from transfers where vehicle_id = :id and day >= :day)").param("id", vehicleId).param("day", today).query(Boolean.class).single();
    }

    public void save(UUID id, TransportController.TransferInput in) {
        db.sql("""
                insert into transfers values (:id, :trip, :vehicle, :day, :from, :until, :pickup, :dropoff)
                on conflict (id) do update set trip_id = excluded.trip_id, vehicle_id = excluded.vehicle_id, day = excluded.day, leaves = excluded.leaves,
                    until = excluded.until, pickup = excluded.pickup, dropoff = excluded.dropoff""")
                .param("id", id).param("trip", in.tripId()).param("vehicle", in.vehicleId()).param("day", in.date()).param("from", in.from()).param("until", in.until())
                .param("pickup", in.pickup().strip()).param("dropoff", in.dropoff().strip()).update();
    }

    void remove(UUID id) {
        db.sql("delete from transfers where id = :id").param("id", id).update();
    }

    public void removeAllOfTrip(UUID tripId) {
        db.sql("delete from transfers where trip_id = :trip").param("trip", tripId).update();
    }
}
