package com.solmare.finance;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class FeeCalculatorTest {
    private static FeeRule rule(FeeKind kind, long amount, boolean active) {
        return new FeeRule(UUID.randomUUID(), kind.name(), kind, amount, active);
    }

    @Test
    void addsEveryActiveRuleInWholeCents() {
        var quote = new StandardFeeCalculator().calculate(33333, 3, 2, List.of(rule(FeeKind.PERCENT, 1050, true), rule(FeeKind.PER_GUEST_NIGHT, 250, true),
                rule(FeeKind.PER_STAY, 28000, true), rule(FeeKind.PER_NIGHT, 100, true), rule(FeeKind.PER_STAY, 99999, false)));
        // 10.5% of 999.99 is 104.99895, which rounds to 105.00.
        assertThat(quote.lines()).extracting(Quote.Line::cents).containsExactly(99999L, 10500L, 1500L, 28000L, 300L);
        assertThat(quote.totalCents()).isEqualTo(140299);
        assertThat(quote.lines().get(1).detail()).isEqualTo("10.5% of the rental");
        assertThat(quote.lines().getFirst().detail()).isEqualTo("3 × €333.33");
    }

    @Test
    void halfACentRoundsUp() {
        assertThat(new StandardFeeCalculator().calculate(50, 1, 1, List.of(rule(FeeKind.PERCENT, 100, true))).lines().get(1).cents()).isEqualTo(1);
    }
}
