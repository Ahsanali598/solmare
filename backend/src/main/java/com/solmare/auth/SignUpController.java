package com.solmare.auth;

import com.solmare.common.web.ApiError;
import com.solmare.staff.StaffMember;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/sign-up")
class SignUpController {
    private static final String BAD_EMAIL = "Enter an email address, such as name@example.com.";

    record Availability(boolean available) {}

    record Address(@NotBlank(message = BAD_EMAIL) @Email(message = BAD_EMAIL) @Size(max = 200, message = "Use up to 200 characters.") String email) {}

    record Confirmation(
            @NotBlank(message = BAD_EMAIL) @Email(message = BAD_EMAIL) @Size(max = 200) String email,
            @NotBlank(message = "Enter the six numbers from the email.") @Size(max = 20, message = "Enter the six numbers from the email.") String code,
            @NotBlank(message = "Enter your full name.") @Size(max = 100, message = "Use up to 100 characters.") String name,
            @NotBlank(message = "Choose a password.") @Size(max = 200, message = "Use a shorter password.") String password) {
        @Override
        public String toString() {
            return "Confirmation[hidden]";
        }
    }

    private final SignUpService signUps;

    SignUpController(SignUpService signUps) {
        this.signUps = signUps;
    }

    @GetMapping
    Availability availability() {
        return new Availability(signUps.isAvailable());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void sendCode(@Valid @RequestBody Address input, HttpServletRequest request) {
        signUps.sendCode(input.email(), request.getRemoteAddr());
    }

    /** Signs the new person in, or answers 204 when an admin must approve them first. */
    @PostMapping("/confirm")
    ResponseEntity<StaffMember> confirm(@Valid @RequestBody Confirmation input, HttpServletRequest request) {
        var person = signUps.confirm(input.email(), input.code(), input.name(), input.password());
        person.ifPresent(p -> SessionFilter.start(request, p));
        return person.map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.noContent().build());
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.TOO_MANY_REQUESTS)
    ApiError tooMany(SignInService.TooManyAttempts e) {
        return new ApiError("Too many codes were asked for. Wait 15 minutes, then try again.");
    }
}
