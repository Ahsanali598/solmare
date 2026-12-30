package com.solmare.staff;

import java.time.OffsetDateTime;
import java.util.UUID;

public record StaffAccount(UUID id, String name, String email, Role role, boolean active, OffsetDateTime lastSignIn, boolean awaitingApproval) {}
