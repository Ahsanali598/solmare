package com.solmare.villas;

import java.util.List;
import java.util.UUID;

public record Villa(UUID id, String name, String place, String photo, String address, double latitude, double longitude, String description,
                    int bedrooms, int bathrooms, int maxGuests, long nightlyCents, UUID ownerId, String ownerName,
                    List<String> amenities, List<String> gallery, List<Closure> blocks) {}
