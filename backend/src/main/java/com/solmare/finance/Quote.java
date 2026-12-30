package com.solmare.finance;

import java.util.List;

public record Quote(int nights, List<Line> lines, long totalCents) {
    public record Line(String label, String detail, long cents) {}

    public static Quote of(int nights, List<Line> lines) {
        return new Quote(nights, lines, lines.stream().mapToLong(Line::cents).sum());
    }
}
