package com.solmare.dashboard;

import com.solmare.dashboard.DashboardController.Dashboard;
import com.solmare.dashboard.DashboardController.Movement;
import com.solmare.dashboard.DashboardController.VillaWeek;
import com.solmare.tasks.TaskService;
import com.solmare.villas.VillaRef;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

@Service
class DashboardService {
    private static final String PHOTO = "(select photo from villa_photos p where p.villa_id = v.id order by position limit 1) as photo";
    private final JdbcClient db;
    private final TaskService tasks;
    private final Clock clock;

    DashboardService(JdbcClient db, TaskService tasks, Clock clock) {
        this.db = db;
        this.tasks = tasks;
        this.clock = clock;
    }

    Dashboard today() {
        var today = LocalDate.now(clock);
        int active = db.sql("select count(*) from trips where status <> 'CANCELLED' and start_date <= :today and end_date > :today")
                .param("today", today).query(Integer.class).single();
        return new Dashboard(today, active, movements(today, "start_date", "arrives", "dropoff"), movements(today, "end_date", "departs", "pickup"), week(today), tasks.today());
    }

    /** The three column names are fixed above, never input. */
    private List<Movement> movements(LocalDate today, String day, String time, String villaSide) {
        return db.sql("""
                select t.id as trip_id, t.number, g.name as guest, t.party_size, t.end_date - t.start_date as nights, t.%2$s as time, v.id, v.name, v.place, %4$s,
                       (select c.name || ', ' || to_char(r.leaves, 'HH24:MI') from transfers r join vehicles c on c.id = r.vehicle_id
                        where r.trip_id = t.id and r.day = :today and r.%3$s = v.name order by r.leaves limit 1) as transfer
                from trips t join villas v on v.id = t.villa_id join contacts g on g.id = t.guest_id
                where t.status <> 'CANCELLED' and t.%1$s = :today order by time, t.number""".formatted(day, time, villaSide, PHOTO))
                .param("today", today)
                .query((rs, n) -> new Movement(rs.getObject("trip_id", UUID.class), "SM-" + rs.getInt("number"), rs.getString("guest"), rs.getInt("party_size"), rs.getInt("nights"),
                        rs.getObject("time", LocalTime.class), villa(rs), rs.getString("transfer"))).list();
    }

    private List<VillaWeek> week(LocalDate today) {
        return db.sql("""
                select v.id, v.name, v.place, %s, array(
                    select exists (select 1 from trips t where t.villa_id = v.id and t.status <> 'CANCELLED' and t.start_date <= cast(:today as date) + n and t.end_date > cast(:today as date) + n)
                    from generate_series(0, 6) n order by n) as booked
                from villas v order by v.name""".formatted(PHOTO))
                .param("today", today).query((rs, n) -> new VillaWeek(villa(rs), Arrays.asList((Boolean[]) rs.getArray("booked").getArray()))).list();
    }

    private static VillaRef villa(ResultSet rs) throws SQLException {
        return new VillaRef(rs.getObject("id", UUID.class), rs.getString("name"), rs.getString("place"), rs.getString("photo"));
    }
}
