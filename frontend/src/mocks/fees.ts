import type { FeeLine, FeeRule, Quote } from '../api/types';
import { euros } from '../lib/money';

/** Sample version of the calculation. The Java service will be the one that counts. */
export function calculateQuote(nightlyCents: number, nights: number, guests: number, rules: FeeRule[]): Quote {
  const rent = nightlyCents * nights;
  const lines: FeeLine[] = [{ label: 'Villa rental', detail: `${nights} × ${euros(nightlyCents)}`, cents: rent }];
  for (const rule of rules.filter((r) => r.active)) {
    const each = euros(rule.amount);
    if (rule.kind === 'PERCENT') lines.push({ label: rule.name, detail: `${rule.amount / 100}% of the rental`, cents: Math.round((rent * rule.amount) / 10_000) });
    if (rule.kind === 'PER_STAY') lines.push({ label: rule.name, detail: 'Once per stay', cents: rule.amount });
    if (rule.kind === 'PER_NIGHT') lines.push({ label: rule.name, detail: `${nights} × ${each}`, cents: rule.amount * nights });
    if (rule.kind === 'PER_GUEST_NIGHT') lines.push({ label: rule.name, detail: `${guests} guests × ${nights} nights × ${each}`, cents: rule.amount * nights * guests });
  }
  return { nights, lines, totalCents: lines.reduce((sum, line) => sum + line.cents, 0) };
}
