package com.solmare.finance;

import com.solmare.common.Text;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Component;

/** Rental plus every active rule. Whole cents throughout, and percentages round half up. */
@Component
class StandardFeeCalculator implements FeeCalculator {

    @Override
    public Quote calculate(long nightlyCents, int nights, int guests, List<FeeRule> rules) {
        long rental = Math.multiplyExact(nightlyCents, nights);
        var lines = new ArrayList<Quote.Line>();
        lines.add(new Quote.Line("Villa rental", nights + " × " + Text.euros(nightlyCents), rental));
        rules.stream().filter(FeeRule::active).forEach(rule -> lines.add(line(rule, rental, nights, guests)));
        return Quote.of(nights, lines);
    }

    private static Quote.Line line(FeeRule rule, long rental, int nights, int guests) {
        long amount = rule.amount();
        return switch (rule.kind()) {
            case PERCENT -> new Quote.Line(rule.name(), BigDecimal.valueOf(amount, 2).stripTrailingZeros().toPlainString() + "% of the rental",
                    BigDecimal.valueOf(rental).multiply(BigDecimal.valueOf(amount, 4)).setScale(0, RoundingMode.HALF_UP).longValueExact());
            case PER_STAY -> new Quote.Line(rule.name(), "Once per stay", amount);
            case PER_NIGHT -> new Quote.Line(rule.name(), nights + " × " + Text.euros(amount), amount * nights);
            case PER_GUEST_NIGHT -> new Quote.Line(rule.name(), guests + " guests × " + nights + " nights × " + Text.euros(amount), amount * nights * guests);
        };
    }
}
