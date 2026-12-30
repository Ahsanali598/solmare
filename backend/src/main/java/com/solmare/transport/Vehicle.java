package com.solmare.transport;

import java.util.UUID;

public record Vehicle(UUID id, String name, String type, String plate, int seats, boolean inService) {}
