package com.solmare.common.web;

/** The body of every refused request. */
public record ApiError(String message, String field) {
    public ApiError(String message) {
        this(message, null);
    }
}
