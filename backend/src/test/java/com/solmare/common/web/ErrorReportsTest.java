package com.solmare.common.web;

import static org.assertj.core.api.Assertions.assertThat;

import io.sentry.SentryEvent;
import io.sentry.protocol.SentryException;
import java.util.List;
import org.junit.jupiter.api.Test;

class ErrorReportsTest {
    @Test
    void reportsKeepTheTypeButNotTheMessage() {
        var exception = new SentryException();
        exception.setType("SQLException");
        exception.setValue("Key (email)=(guest@example.com) already exists");
        var event = new SentryEvent();
        event.setExceptions(List.of(exception));

        var sent = ErrorReports.withoutMessages(event).getExceptions().getFirst();
        assertThat(sent.getType()).isEqualTo("SQLException");
        assertThat(sent.getValue()).isNull();
    }
}
