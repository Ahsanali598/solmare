package com.solmare.villas;

import com.solmare.common.Text;
import com.solmare.common.web.RuleException;
import java.time.LocalDate;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** The one place that decides whether a villa is free. Call it after locking the villa. */
@Component
public class Availability {
    private final JdbcClient db;

    Availability(JdbcClient db) {
        this.db = db;
    }

    public static void requireDates(LocalDate start, LocalDate end) {
        if (!end.isAfter(start)) throw new RuleException("end", "The departure must be after the arrival.");
        if (end.isAfter(start.plusYears(1))) throw new RuleException("end", "Choose dates within one year of each other.");
    }

    /** Explains what is in the way. exceptTrip is the trip being edited, or null. */
    public void requireFree(Villa villa, LocalDate start, LocalDate end, UUID exceptTrip) {
        db.sql("""
                select start_date, end_date, number from trips
                where villa_id = :villa and status <> 'CANCELLED' and start_date < :end and end_date > :start and id is distinct from :except
                order by start_date limit 1""")
                .param("villa", villa.id()).param("start", start).param("end", end).param("except", exceptTrip, java.sql.Types.OTHER)
                .query((rs, n) -> villa.name() + " is already booked " + Text.dates(rs.getObject(1, LocalDate.class), rs.getObject(2, LocalDate.class)) + " (SM-" + rs.getInt(3) + ").")
                .optional().ifPresent(message -> { throw new RuleException("start", message); });
        villa.blocks().stream().filter(c -> c.start().isBefore(end) && c.end().isAfter(start)).findFirst().ifPresent(c -> {
            throw new RuleException("start", villa.name() + " is closed " + Text.dates(c.start(), c.end()) + ": " + c.reason() + ".");
        });
    }
}
