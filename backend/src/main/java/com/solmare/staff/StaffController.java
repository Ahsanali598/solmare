package com.solmare.staff;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class StaffController {
    record Concierge(UUID id, String name) {}

    record PasswordLink(String token) {}

    record Input(
            @NotBlank(message = "Enter the full name.") @Size(max = 100, message = "Use up to 100 characters.") String name,
            @NotBlank(message = "Enter a work email address.") @Email(message = "Enter a work email address.") @Size(max = 200, message = "Use up to 200 characters.") String email,
            @NotNull(message = "Choose a role.") Role role,
            boolean active) {}

    private final StaffService staff;

    StaffController(StaffService staff) {
        this.staff = staff;
    }

    /** The short list for assigning trips. Every role may read it. */
    @GetMapping("/api/concierges")
    List<Concierge> concierges() {
        return staff.concierges();
    }

    @GetMapping("/api/admin/staff")
    List<StaffAccount> list() {
        return staff.list();
    }

    @PostMapping("/api/admin/staff")
    StaffAccount create(@Valid @RequestBody Input input) {
        return staff.save(null, input);
    }

    @PutMapping("/api/admin/staff/{id}")
    StaffAccount update(@PathVariable UUID id, @Valid @RequestBody Input input) {
        return staff.save(id, input);
    }

    @PostMapping("/api/admin/staff/{id}/password-link")
    PasswordLink passwordLink(@PathVariable UUID id) {
        return new PasswordLink(staff.passwordLink(id));
    }
}
