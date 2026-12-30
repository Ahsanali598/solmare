package com.solmare.trips;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.solmare.ApiTest;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Real commits from several threads, because that is where double bookings happen. */
@Transactional(propagation = Propagation.NOT_SUPPORTED)
class DoubleBookingRaceTest extends ApiTest {

    @AfterEach
    void cleanUp() {
        db.sql("delete from trips where start_date >= :day").param("day", day(200)).update();
    }

    @Test
    void onlyOneOfManySimultaneousBookingsWins() throws Exception {
        String json = tripJson("Corte Antica", 200, 205, 2);
        assertThat(together(6, () -> send(OPERATIONS, "POST", "/api/trips", json).andReturn().getResponse().getStatus()))
                .containsOnlyOnce(200).filteredOn(s -> s != 200).hasSize(5).allMatch(s -> s == 422 || s == 409);
    }

    @Test
    void simultaneousPaymentsNeverExceedThePrice() throws Exception {
        send(OPERATIONS, "POST", "/api/trips", tripJson("Corte Antica", 210, 215, 2));
        var id = id("select id from trips where start_date = '" + day(210) + "'");
        String json = "{\"tripId\":\"%s\",\"cents\":448500,\"outcome\":\"APPROVE\"}".formatted(id);
        try {
            assertThat(together(4, () -> send(OPERATIONS, "POST", "/api/payments", json).andReturn().getResponse().getStatus())).containsOnlyOnce(200);
        } finally {
            db.sql("delete from payments where trip_id = :id").param("id", id).update();
        }
    }

    /** Even code that skips the service cannot store an overlap. */
    @Test
    void theDatabaseItselfRefusesAnOverlap() {
        assertThatThrownBy(() -> db.sql("""
                insert into trips (villa_id, guest_id, concierge_id, party_size, start_date, end_date, arrives, departs)
                select villa_id, guest_id, concierge_id, 1, start_date + 1, end_date + 1, arrives, departs from trips where number = 2058""").update())
                .isInstanceOf(DataIntegrityViolationException.class).hasMessageContaining("no_double_booking");
    }

    private static List<Integer> together(int count, Callable<Integer> work) throws Exception {
        var start = new CyclicBarrier(count);
        try (var pool = Executors.newFixedThreadPool(count)) {
            var results = java.util.stream.IntStream.range(0, count).mapToObj(i -> pool.submit(() -> {
                start.await();
                return work.call();
            })).toList();
            var statuses = new java.util.ArrayList<Integer>();
            for (var result : results) statuses.add(result.get());
            return statuses;
        }
    }
}
