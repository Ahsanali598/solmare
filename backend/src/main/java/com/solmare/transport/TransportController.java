package com.solmare.transport;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class TransportController {
    record VehicleInput(
            @NotBlank(message = "Enter a name the team will recognise.") @Size(max = 60, message = "Use up to 60 characters.") String name,
            @NotNull(message = "Choose a type.") @Pattern(regexp = "Car|Minibus|Boat|Buggy", message = "Choose a type.") String type,
            @NotBlank(message = "Enter the plate or boat number.") @Size(max = 20, message = "Use up to 20 characters.") String plate,
            @Min(value = 1, message = "Enter 1 to 60.") @Max(value = 60, message = "Enter 1 to 60.") int seats,
            boolean inService) {}

    public record TransferInput(
            @NotNull(message = "Choose the trip.") UUID tripId,
            @NotNull(message = "Choose a vehicle.") UUID vehicleId,
            @NotNull(message = "Choose a day.") LocalDate date,
            @NotNull(message = "Enter a time.") LocalTime from,
            @NotNull(message = "Enter a time.") LocalTime until,
            @NotBlank(message = "Enter where the guests are collected.") @Size(max = 100, message = "Use up to 100 characters.") String pickup,
            @NotBlank(message = "Enter where they are going.") @Size(max = 100, message = "Use up to 100 characters.") String dropoff) {}

    private final TransportService transport;

    TransportController(TransportService transport) {
        this.transport = transport;
    }

    @GetMapping("/api/vehicles")
    List<Vehicle> vehicles() {
        return transport.vehicles();
    }

    @PostMapping("/api/vehicles")
    Vehicle createVehicle(@Valid @RequestBody VehicleInput input) {
        return transport.saveVehicle(null, input);
    }

    @PutMapping("/api/vehicles/{id}")
    Vehicle updateVehicle(@PathVariable UUID id, @Valid @RequestBody VehicleInput input) {
        return transport.saveVehicle(id, input);
    }

    @GetMapping("/api/transfers")
    List<Transfer> transfers(@RequestParam(required = false) UUID tripId) {
        return transport.transfers(tripId);
    }

    @PostMapping("/api/transfers")
    Transfer createTransfer(@Valid @RequestBody TransferInput input) {
        return transport.saveTransfer(null, input);
    }

    @PutMapping("/api/transfers/{id}")
    Transfer updateTransfer(@PathVariable UUID id, @Valid @RequestBody TransferInput input) {
        return transport.saveTransfer(id, input);
    }

    @DeleteMapping("/api/transfers/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void removeTransfer(@PathVariable UUID id) {
        transport.removeTransfer(id);
    }
}
