package com.solmare.common.web;

/** A business rule said no. The message is written for the person using the app. */
public class RuleException extends RuntimeException {
    private final String field;

    public RuleException(String field, String message) {
        super(message);
        this.field = field;
    }

    public RuleException(String message) {
        this(null, message);
    }

    /** The form field to show the message beside, or null for the whole form. */
    public String field() {
        return field;
    }
}
