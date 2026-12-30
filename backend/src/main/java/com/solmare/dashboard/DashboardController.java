package com.solmare.dashboard;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.solmare.tasks.Task;
import com.solmare.villas.VillaRef;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class DashboardController {
    record Movement(UUID tripId, String tripRef, String guest, int partySize, int nights, @JsonFormat(pattern = "HH:mm") LocalTime time, VillaRef villa, String transfer) {}

    /** One entry per night, starting tonight. */
    record VillaWeek(VillaRef villa, List<Boolean> booked) {}

    record Dashboard(LocalDate date, int activeTrips, List<Movement> arrivals, List<Movement> departures, List<VillaWeek> week, List<Task> tasks) {}

    private final DashboardService dashboard;

    DashboardController(DashboardService dashboard) {
        this.dashboard = dashboard;
    }

    @GetMapping("/api/dashboard")
    Dashboard today() {
        return dashboard.today();
    }
}
