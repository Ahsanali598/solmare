package com.solmare.villas;

import java.util.UUID;

/** The few villa details shown beside a trip. */
public record VillaRef(UUID id, String name, String place, String photo) {}
