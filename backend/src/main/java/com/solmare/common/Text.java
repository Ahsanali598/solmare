package com.solmare.common;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Objects;

/** Small wording helpers shared by messages, prices and the audit log. */
public final class Text {
    private static final DateTimeFormatter SHORT = DateTimeFormatter.ofPattern("d MMM", Locale.ENGLISH);
    private static final DateTimeFormatter FULL = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH);

    private Text() {}

    public static String euros(long cents) {
        return String.format(Locale.ENGLISH, "€%,d.%02d", cents / 100, cents % 100);
    }

    public static String dates(LocalDate start, LocalDate end) {
        return SHORT.format(start) + " to " + FULL.format(end);
    }

    /** Trims entries and drops blanks and repeats, keeping the order. */
    public static List<String> tidy(List<String> entries) {
        return entries.stream().map(String::strip).filter(s -> !s.isEmpty()).distinct().toList();
    }

    /** Collects what changed, for the audit log. */
    public static final class Changes {
        private final List<String> parts = new ArrayList<>();

        public Changes add(String label, Object before, Object after) {
            if (!Objects.equals(before, after)) parts.add(label + ": " + before + " → " + after);
            return this;
        }

        /** For private values: says that it changed, not what it was. */
        public Changes hidden(String label, Object before, Object after) {
            if (!Objects.equals(before, after)) parts.add(label + " changed");
            return this;
        }

        @Override
        public String toString() {
            return String.join(", ", parts);
        }
    }
}
