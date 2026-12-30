package com.solmare.notifications;

import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/** Writes notifications to the log instead of sending them. Ids only, no names. */
@Component
class LogNotifier implements Notifier {
    private static final Logger log = LoggerFactory.getLogger(LogNotifier.class);

    @Override
    public void tripChanged(UUID staffId, String tripRef, String change) {
        log.info("Notification for staff {}: trip {} {}", staffId, tripRef, change);
    }
}
