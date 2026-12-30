package com.solmare.common.web;

import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

/** Turns errors into short answers. Nothing here repeats what the person sent or how the server works. */
@RestControllerAdvice
class ErrorHandler {
    private static final Logger log = LoggerFactory.getLogger(ErrorHandler.class);
    private static final Map<String, ApiError> CONSTRAINTS = Map.of(
            "no_double_booking", new ApiError("Someone else just booked these dates. Choose others.", "start"),
            "no_double_closure", new ApiError("These dates are already closed.", "start"),
            "no_vehicle_clash", new ApiError("Someone else just booked this vehicle. Choose another.", "vehicleId"),
            "contacts_email", new ApiError("Another contact already uses this email.", "email"),
            "staff_email", new ApiError("Another account already uses this email.", "email"),
            "vehicles_plate", new ApiError("Another vehicle already has this plate.", "plate"));

    private final ErrorReports reports;

    ErrorHandler(ErrorReports reports) {
        this.reports = reports;
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.UNPROCESSABLE_CONTENT)
    ApiError rule(RuleException e) {
        return new ApiError(e.getMessage(), e.field());
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.NOT_FOUND)
    ApiError missing(NotFoundException e) {
        return new ApiError(e.getMessage());
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.FORBIDDEN)
    ApiError forbidden(AccessDeniedException e) {
        return new ApiError("Your role doesn’t allow this.");
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    ApiError invalid(MethodArgumentNotValidException e) {
        var error = e.getBindingResult().getFieldError();
        return error == null ? new ApiError("Check the form and try again.") : new ApiError(error.getDefaultMessage(), error.getField());
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class})
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    ApiError unreadable(Exception e) {
        return new ApiError("The request could not be read.");
    }

    /** Two people saved at the same moment and the database refused the second. */
    @ExceptionHandler
    @ResponseStatus(HttpStatus.CONFLICT)
    ApiError conflict(DataIntegrityViolationException e) {
        String cause = String.valueOf(e.getMostSpecificCause().getMessage());
        return CONSTRAINTS.entrySet().stream().filter(c -> cause.contains('"' + c.getKey() + '"')).map(Map.Entry::getValue).findFirst()
                .orElse(new ApiError("This was changed by someone else. Reload and try again."));
    }

    @ExceptionHandler
    ResponseEntity<ApiError> unexpected(Exception e) {
        // Spring's own refusals, such as an unknown address, carry their status.
        if (e instanceof ErrorResponse known) return ResponseEntity.status(known.getStatusCode()).body(new ApiError("The request could not be handled."));
        // Messages can contain personal data, so log only the type and place.
        var top = e.getStackTrace().length > 0 ? e.getStackTrace()[0] : null;
        log.error("Unexpected {} at {}", e.getClass().getName(), top);
        reports.send(e);
        return ResponseEntity.internalServerError().body(new ApiError("Something went wrong on our side. Try again."));
    }
}
