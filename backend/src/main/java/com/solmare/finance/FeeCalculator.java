package com.solmare.finance;

import java.util.List;

/** Works out the price of a stay. Kept behind an interface so another country's tax rules can replace it. */
public interface FeeCalculator {
    Quote calculate(long nightlyCents, int nights, int guests, List<FeeRule> rules);
}
