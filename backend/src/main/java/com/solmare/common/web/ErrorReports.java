package com.solmare.common.web;

import io.sentry.Sentry;
import io.sentry.SentryEvent;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** Sends unexpected errors to Sentry when a DSN is set. Each report names the commit that is running. */
@Component
class ErrorReports {

    ErrorReports(@Value("${solmare.sentry-dsn}") String dsn, @Value("${solmare.release}") String release) {
        if (dsn.isBlank()) return;
        Sentry.init(options -> {
            options.setDsn(dsn);
            options.setRelease(release);
            options.setSendDefaultPii(false);
            options.setAttachServerName(false);
            options.setMaxBreadcrumbs(0);
            options.setBeforeSend((event, hint) -> withoutMessages(event));
        });
    }

    void send(Exception e) {
        Sentry.captureException(e);
    }

    /** Messages can quote personal data. The type and stack trace are enough to find the fault. */
    static SentryEvent withoutMessages(SentryEvent event) {
        if (event.getExceptions() != null) event.getExceptions().forEach(e -> e.setValue(null));
        event.setMessage(null);
        event.setRequest(null);
        event.setUser(null);
        return event;
    }
}
