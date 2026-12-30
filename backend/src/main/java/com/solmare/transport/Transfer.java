package com.solmare.transport;

import com.fasterxml.jackson.annotation.JsonFormat;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.UUID;

public record Transfer(UUID id, UUID tripId, String tripRef, String guestName, UUID vehicleId, String vehicleName, LocalDate date,
                       @JsonFormat(pattern = "HH:mm") LocalTime from, @JsonFormat(pattern = "HH:mm") LocalTime until, String pickup, String dropoff) {}
