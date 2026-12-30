package com.solmare.trips;

import com.solmare.finance.Quote;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class TripController {
    record Page(List<Trip> items, int total, int pageSize) {}

    record Move(@NotNull TripStatus status, @Size(max = 200, message = "Use up to 200 characters.") String note) {}

    record Input(
            @NotNull(message = "Choose a villa.") UUID villaId,
            @NotNull(message = "Choose the lead guest.") UUID guestId,
            @NotNull(message = "Choose who looks after this trip.") UUID conciergeId,
            @Min(value = 1, message = "Enter the number of guests.") @Max(value = 40, message = "Enter up to 40 guests.") int partySize,
            @NotNull(message = "Choose the arrival date.") LocalDate start,
            @NotNull(message = "Choose the departure date.") LocalDate end,
            @NotNull(message = "Enter a time.") LocalTime arrives,
            @NotNull(message = "Enter a time.") LocalTime departs,
            @NotNull @Size(max = 1000, message = "Use up to 1,000 characters.") String notes) {}

    private final TripService trips;

    TripController(TripService trips) {
        this.trips = trips;
    }

    @GetMapping("/api/trips")
    Page search(@RequestParam(defaultValue = "") String search, @RequestParam(defaultValue = "") String status,
            @RequestParam(defaultValue = "") String villaId, @RequestParam(defaultValue = "1") int page) {
        return trips.search(search, status, villaId, Math.clamp(page, 1, 100_000));
    }

    @GetMapping("/api/trips/between")
    List<Trip> between(@RequestParam LocalDate start, @RequestParam LocalDate end) {
        return trips.between(start, end);
    }

    @GetMapping("/api/contacts/{guestId}/trips")
    List<Trip> ofGuest(@PathVariable UUID guestId) {
        return trips.ofGuest(guestId);
    }

    @GetMapping("/api/trips/{id}")
    Trip get(@PathVariable UUID id) {
        return trips.get(id);
    }

    @GetMapping("/api/quote")
    Quote quote(@RequestParam UUID villaId, @RequestParam LocalDate start, @RequestParam LocalDate end, @RequestParam int partySize) {
        return trips.quote(villaId, start, end, Math.clamp(partySize, 1, 40));
    }

    @PostMapping("/api/trips")
    Trip create(@Valid @RequestBody Input input) {
        return trips.create(input);
    }

    @PutMapping("/api/trips/{id}")
    Trip update(@PathVariable UUID id, @Valid @RequestBody Input input) {
        return trips.update(id, input);
    }

    @PostMapping("/api/trips/{id}/status")
    Trip move(@PathVariable UUID id, @Valid @RequestBody Move move) {
        return trips.move(id, move.status(), move.note());
    }
}
