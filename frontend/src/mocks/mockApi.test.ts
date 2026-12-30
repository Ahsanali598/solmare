import { beforeEach, describe, expect, it } from 'vitest';
import type { TripInput } from '../api/types';
import { addDays, staysOverlap, today } from '../lib/dates';
import { parseEuros } from '../lib/money';
import { sampleUsers } from './data';
import { calculateQuote } from './fees';
import { mockApi } from './mockApi';

const day = (n: number) => addDays(today(), n);
const signInAs = (role: string) => sessionStorage.setItem('solmare-sample-user', JSON.stringify(sampleUsers.find((u) => u.role === role)));
const trip = (over: Partial<TripInput>): TripInput => ({
  villaId: 'corte', guestId: 'c5', conciergeId: 'u3', partySize: 2, start: day(40), end: day(45), arrives: '16:00', departs: '10:00', notes: '', ...over,
});
beforeEach(() => signInAs('ADMIN'));

describe('villa bookings', () => {
  it('refuses overlapping stays and names the trip in the way', async () => {
    const first = await mockApi.saveTrip(trip({}));
    await expect(mockApi.saveTrip(trip({ start: day(44), end: day(48) }))).rejects.toThrow(first.ref);
  });
  it('allows an arrival on another guest’s departure day', async () => {
    await expect(mockApi.saveTrip(trip({ start: day(45), end: day(47) }))).resolves.toBeTruthy();
  });
  it('lets a trip keep its own dates when it is edited', async () => {
    const saved = await mockApi.saveTrip(trip({ start: day(60), end: day(64) }));
    await expect(mockApi.saveTrip(trip({ start: day(61), end: day(65) }), saved.id)).resolves.toMatchObject({ start: day(61) });
  });
  it('frees the dates when a trip is cancelled', async () => {
    const saved = await mockApi.saveTrip(trip({ start: day(70), end: day(74) }));
    await mockApi.moveTrip(saved.id, 'CANCELLED', 'Plans changed');
    await expect(mockApi.saveTrip(trip({ start: day(70), end: day(74) }))).resolves.toBeTruthy();
  });
  it('refuses closed dates, backwards dates and parties that are too large', async () => {
    await expect(mockApi.saveTrip(trip({ start: day(13), end: day(15) }))).rejects.toThrow('Boiler replacement');
    await expect(mockApi.saveTrip(trip({ start: day(80), end: day(80) }))).rejects.toMatchObject({ field: 'end' });
    await expect(mockApi.saveTrip(trip({ start: day(80), end: day(82), partySize: 7 }))).rejects.toMatchObject({ field: 'partySize' });
  });
});

describe('vehicle bookings', () => {
  const transfer = { tripId: 't2061', vehicleId: 'v1', date: day(1), from: '15:30', until: '17:00', pickup: 'A', dropoff: 'B' };
  it('refuses a vehicle that is already out', async () => {
    await expect(mockApi.saveTransfer(transfer)).rejects.toThrow('already booked 14:45 to 16:00');
  });
  it('allows a booking that starts when the last one ends', async () => {
    await expect(mockApi.saveTransfer({ ...transfer, from: '16:00' })).resolves.toBeTruthy();
  });
  it('refuses a vehicle with too few seats', async () => {
    await expect(mockApi.saveTransfer({ ...transfer, tripId: 't2046', date: day(2) })).rejects.toThrow('5 seats');
  });
});

describe('fees', () => {
  it('adds each kind of active rule and rounds to whole cents', () => {
    const quote = calculateQuote(33333, 3, 2, [
      { id: '1', name: 'VAT', kind: 'PERCENT', amount: 1050, active: true },
      { id: '2', name: 'Tax', kind: 'PER_GUEST_NIGHT', amount: 250, active: true },
      { id: '3', name: 'Cleaning', kind: 'PER_STAY', amount: 28000, active: true },
      { id: '4', name: 'Heating', kind: 'PER_NIGHT', amount: 100, active: true },
      { id: '5', name: 'Off', kind: 'PER_STAY', amount: 99999, active: false },
    ]);
    // 99999 + 10500 (10499.895 rounded) + 1500 + 28000 + 300
    expect(quote.lines.map((l) => l.cents)).toEqual([99999, 10500, 1500, 28000, 300]);
    expect(quote.totalCents).toBe(140299);
  });
  it('refuses to take more than is owed', async () => {
    const { quote, paidCents } = await mockApi.getTrip('t2063');
    await expect(mockApi.takeTestPayment('t2063', quote.totalCents - paidCents + 1, 'approve')).rejects.toMatchObject({ field: 'amount' });
  });
});

describe('private details', () => {
  it('are left out for concierge staff, and survive their edits', async () => {
    signInAs('CONCIERGE');
    const seen = await mockApi.getContact('c4');
    expect([seen.idDocument, seen.homeAddress]).toEqual([null, null]);
    await mockApi.saveContact({ ...seen, notes: 'Prefers a quiet table' }, 'c4');
    signInAs('ADMIN');
    expect(await mockApi.getContact('c4')).toMatchObject({ idDocument: 'SAMPLE-C4', notes: 'Prefers a quiet table' });
  });
});

describe('admin safety', () => {
  it('stops admins from removing their own access', async () => {
    await expect(mockApi.saveStaff({ name: 'Marta Velloni', email: 'admin@solmare.example', role: 'CONCIERGE', active: true }, 'u1')).rejects.toMatchObject({ field: 'role' });
  });
  it('records changes in the audit log', async () => {
    await mockApi.setFlag('villa-map', false);
    expect((await mockApi.getAudit())[0]).toMatchObject({ who: 'Marta Velloni', action: 'Turned off', subject: 'Feature: Villa map' });
    await mockApi.setFlag('villa-map', true);
  });
});

describe('dates and money', () => {
  it('counts across daylight saving and month ends', () => {
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(staysOverlap({ start: '2026-01-01', end: '2026-01-05' }, { start: '2026-01-05', end: '2026-01-08' })).toBe(false);
  });
  it.each([['1250', 125000], ['1250.5', 125050], ['0.07', 7], ['1,250', null], ['-5', null], ['1.234', null], ['', null]])('reads %s as %s cents', (text, cents) => {
    expect(parseEuros(text)).toBe(cents);
  });
});
