package com.solmare.contacts;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/contacts")
class ContactController {
    record Input(
            @NotBlank(message = "Enter the full name.") @Size(max = 100, message = "Use up to 100 characters.") String name,
            @NotNull(message = "Choose a type.") ContactKind kind,
            @NotBlank(message = "Enter an email address.") @Email(message = "Enter an email address, such as name@guest.example.") @Size(max = 200, message = "Use up to 200 characters.") String email,
            @NotNull(message = "Enter a phone number.") @Pattern(regexp = "\\s*\\+?[\\d ()-]{6,20}\\s*", message = "Enter a phone number with its country code.") String phone,
            @NotBlank(message = "Enter the country.") @Size(max = 80, message = "Use up to 80 characters.") String country,
            @NotNull @Size(max = 20, message = "Use up to 20 preferences.") List<@NotNull @Size(max = 100, message = "Keep each preference under 100 characters.") String> preferences,
            @NotNull @Size(max = 1000, message = "Use up to 1,000 characters.") String notes,
            @Size(max = 40, message = "Use up to 40 characters.") String idDocument,
            @Size(max = 200, message = "Use up to 200 characters.") String homeAddress) {
        @Override
        public String toString() {
            return "Input[hidden]";
        }
    }

    private final ContactService contacts;

    ContactController(ContactService contacts) {
        this.contacts = contacts;
    }

    @GetMapping
    List<Contact> search(@RequestParam ContactKind kind, @RequestParam(defaultValue = "") String search) {
        return contacts.search(kind, search);
    }

    @GetMapping("/{id}")
    Contact get(@PathVariable UUID id) {
        return contacts.get(id);
    }

    @PostMapping
    Contact create(@Valid @RequestBody Input input) {
        return contacts.create(input);
    }

    @PutMapping("/{id}")
    Contact update(@PathVariable UUID id, @Valid @RequestBody Input input) {
        return contacts.update(id, input);
    }
}
