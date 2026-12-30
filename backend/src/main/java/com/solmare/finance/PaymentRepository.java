package com.solmare.finance;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class PaymentRepository {
    private static final String SELECT = """
            select p.id, p.trip_id, 'SM-' || t.number as trip_ref, g.name as guest_name, p.cents, p.status, p.reference, p.at, coalesce(s.name, 'System') as "by"
            from payments p join trips t on t.id = p.trip_id join contacts g on g.id = t.guest_id left join staff s on s.id = p.staff_id\s""";
    private final JdbcClient db;

    PaymentRepository(JdbcClient db) {
        this.db = db;
    }

    List<Payment> findAll() {
        return db.sql(SELECT + "order by p.at desc limit 500").query(Payment.class).list();
    }

    List<Payment> ofTrip(UUID tripId) {
        return db.sql(SELECT + "where p.trip_id = :trip order by p.at desc").param("trip", tripId).query(Payment.class).list();
    }

    Optional<Payment> find(UUID id) {
        return db.sql(SELECT + "where p.id = :id").param("id", id).query(Payment.class).optional();
    }

    void insert(UUID id, UUID tripId, long cents, Payment.Status status, String reference, UUID staffId) {
        db.sql("insert into payments (id, trip_id, cents, status, reference, staff_id) values (:id, :trip, :cents, :status, :reference, :staff)")
                .param("id", id).param("trip", tripId).param("cents", cents).param("status", status.name()).param("reference", reference).param("staff", staffId).update();
    }

    /** False when it was not in a paid state, so a double click refunds once. */
    boolean markRefunded(UUID id) {
        return db.sql("update payments set status = 'REFUNDED' where id = :id and status = 'SUCCEEDED'").param("id", id).update() > 0;
    }
}
