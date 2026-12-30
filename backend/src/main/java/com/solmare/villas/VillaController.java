package com.solmare.villas;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/villas")
class VillaController {
    record Input(
            @NotBlank(message = "Enter the villa’s name.") @Size(max = 80, message = "Use up to 80 characters.") String name,
            @NotBlank(message = "Enter the region or island.") @Size(max = 80, message = "Use up to 80 characters.") String place,
            @NotBlank(message = "Enter the address.") @Size(max = 200, message = "Use up to 200 characters.") String address,
            @NotNull(message = "Enter a number from -90 to 90.") @DecimalMin(value = "-90", message = "Enter a number from -90 to 90.") @DecimalMax(value = "90", message = "Enter a number from -90 to 90.") Double latitude,
            @NotNull(message = "Enter a number from -180 to 180.") @DecimalMin(value = "-180", message = "Enter a number from -180 to 180.") @DecimalMax(value = "180", message = "Enter a number from -180 to 180.") Double longitude,
            @NotNull @Size(max = 1000, message = "Use up to 1,000 characters.") String description,
            @Min(value = 1, message = "Enter 1 to 30.") @Max(value = 30, message = "Enter 1 to 30.") int bedrooms,
            @Min(value = 1, message = "Enter 1 to 30.") @Max(value = 30, message = "Enter 1 to 30.") int bathrooms,
            @Min(value = 1, message = "Enter 1 to 40.") @Max(value = 40, message = "Enter 1 to 40.") int maxGuests,
            @Min(value = 1, message = "Enter an amount above zero.") @Max(value = 10_000_000, message = "Enter up to €100,000.") long nightlyCents,
            @NotNull(message = "Choose the owner.") UUID ownerId,
            @NotNull @Size(max = 30, message = "Use up to 30 amenities.") List<@NotNull @Size(max = 60, message = "Keep each amenity under 60 characters.") String> amenities) {}

    record ClosureInput(
            @NotNull(message = "Choose a date.") LocalDate start,
            @NotNull(message = "Choose a date.") LocalDate end,
            @NotBlank(message = "Write a reason.") @Size(max = 120, message = "Use up to 120 characters.") String reason) {}

    private final VillaService villas;

    VillaController(VillaService villas) {
        this.villas = villas;
    }

    @GetMapping
    List<Villa> list() {
        return villas.list();
    }

    @GetMapping("/free")
    List<Villa> free(@RequestParam LocalDate start, @RequestParam LocalDate end, @RequestParam int guests) {
        return villas.free(start, end, guests);
    }

    @GetMapping("/{id}")
    Villa get(@PathVariable UUID id) {
        return villas.get(id);
    }

    @PostMapping
    Villa create(@Valid @RequestBody Input input) {
        return villas.save(null, input);
    }

    @PutMapping("/{id}")
    Villa update(@PathVariable UUID id, @Valid @RequestBody Input input) {
        return villas.save(id, input);
    }

    @PostMapping("/{id}/closures")
    Villa close(@PathVariable UUID id, @Valid @RequestBody ClosureInput input) {
        return villas.close(id, input);
    }

    @DeleteMapping("/{id}/closures/{closureId}")
    Villa reopen(@PathVariable UUID id, @PathVariable UUID closureId) {
        return villas.reopen(id, closureId);
    }
}
