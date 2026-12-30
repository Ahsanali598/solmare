package com.solmare.auth;

import com.solmare.common.web.ApiError;
import com.solmare.staff.StaffMember;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
class SessionController {
    record SignIn(@NotBlank @Size(max = 200) String email, @NotBlank @Size(max = 200) String password) {
        @Override
        public String toString() {
            return "SignIn[hidden]";
        }
    }

    record NewPassword(@NotBlank @Size(max = 100) String token, @NotBlank @Size(max = 200) String password) {
        @Override
        public String toString() {
            return "NewPassword[hidden]";
        }
    }

    private final SignInService signIns;

    SessionController(SignInService signIns) {
        this.signIns = signIns;
    }

    /** Who is signed in, or 204 for nobody. Also hands the browser its CSRF cookie. */
    @GetMapping("/api/session")
    ResponseEntity<StaffMember> current(@AuthenticationPrincipal Object principal, CsrfToken csrf) {
        // Spring sends the cookie only once the token is read.
        csrf.getToken();
        return principal instanceof StaffMember staff ? ResponseEntity.ok(staff) : ResponseEntity.noContent().build();
    }

    @PostMapping("/api/session")
    ResponseEntity<Object> signIn(@Valid @RequestBody SignIn input, HttpServletRequest request) {
        var staff = signIns.signIn(input.email(), input.password(), request.getRemoteAddr());
        if (staff.isEmpty())
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(new ApiError("That email and password don’t match. Check both and try again."));
        // A fresh session every time, so an id planted before sign-in is worthless.
        var old = request.getSession(false);
        if (old != null) old.invalidate();
        request.getSession(true).setAttribute(SessionFilter.STAFF_ID, staff.get().id().toString());
        return ResponseEntity.ok(staff.get());
    }

    @DeleteMapping("/api/session")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void signOut(HttpServletRequest request) {
        var session = request.getSession(false);
        if (session != null) session.invalidate();
    }

    @PostMapping("/api/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void setPassword(@Valid @RequestBody NewPassword input) {
        signIns.setPassword(input.token(), input.password());
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.TOO_MANY_REQUESTS)
    ApiError tooMany(SignInService.TooManyAttempts e) {
        return new ApiError("Too many attempts. Wait 15 minutes, then try again.");
    }
}
