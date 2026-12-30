package com.solmare.transport;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class VehicleRepository {
    private final JdbcClient db;

    VehicleRepository(JdbcClient db) {
        this.db = db;
    }

    List<Vehicle> findAll() {
        return db.sql("select * from vehicles order by in_service desc, name").query(Vehicle.class).list();
    }

    /** Makes other bookings of this vehicle wait until the current one is finished. */
    Optional<Vehicle> lock(UUID id) {
        return db.sql("select * from vehicles where id = :id for update").param("id", id).query(Vehicle.class).optional();
    }

    boolean plateTaken(String plate, UUID except) {
        return db.sql("select exists (select 1 from vehicles where lower(plate) = lower(:plate) and id <> :except)")
                .param("plate", plate).param("except", except).query(Boolean.class).single();
    }

    public void save(Vehicle v) {
        db.sql("""
                insert into vehicles values (:id, :name, :type, :plate, :seats, :inService)
                on conflict (id) do update set name = excluded.name, type = excluded.type, plate = excluded.plate, seats = excluded.seats, in_service = excluded.in_service""")
                .param("id", v.id()).param("name", v.name()).param("type", v.type()).param("plate", v.plate()).param("seats", v.seats()).param("inService", v.inService()).update();
    }
}
