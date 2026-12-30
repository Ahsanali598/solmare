package com.solmare.common.web;

public class NotFoundException extends RuntimeException {
    public NotFoundException() {
        super("This record no longer exists.");
    }
}
