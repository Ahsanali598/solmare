package com.solmare.notifications;

import java.util.UUID;

/** Tells staff about changes to their work. An email or chat version can replace the current one. */
public interface Notifier {
    void tripChanged(UUID staffId, String tripRef, String change);
}
