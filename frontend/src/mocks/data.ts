import type {
  AuditEntry, Contact, CrmEntry, FeeRule, Flag, Payment, StaffAccount, Task, Transfer, TransferInput, TripStatus, Vehicle, Villa,
} from '../api/types';
import { addDays, today } from '../lib/dates';

/** Invented sample data. No real guests, staff or villas. Dates follow today, so it always looks current. */
const day = (offset: number) => addDays(today(), offset);
const at = (offset: number, time: string) => `${day(offset)}T${time}:00`;

export const staff: StaffAccount[] = [
  { id: 'u1', name: 'Marta Velloni', email: 'admin@solmare.example', role: 'ADMIN', active: true, lastSignIn: at(0, '08:02'), awaitingApproval: false },
  { id: 'u2', name: 'Teo Castellane', email: 'operations@solmare.example', role: 'OPERATIONS', active: true, lastSignIn: at(0, '07:41'), awaitingApproval: false },
  { id: 'u3', name: 'Ines Corvara', email: 'concierge@solmare.example', role: 'CONCIERGE', active: true, lastSignIn: at(-1, '16:20'), awaitingApproval: false },
  { id: 'u4', name: 'Pavel Orsanne', email: 'pavel@solmare.example', role: 'CONCIERGE', active: true, lastSignIn: at(-1, '09:12'), awaitingApproval: false },
  { id: 'u5', name: 'Lidia Montferro', email: 'lidia@solmare.example', role: 'OPERATIONS', active: false, lastSignIn: null, awaitingApproval: false },
];
/** The accounts offered on the sign-in page. */
export const sampleUsers = staff.slice(0, 3);

const person = (id: string, name: string, kind: Contact['kind'], country: string, preferences: string[], notes = ''): Contact => ({
  id, name, kind, country, preferences, notes,
  email: `${name.toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '').replace(/ +/g, '.')}@guest.example`,
  phone: `+00 555 01${id.slice(1).padStart(2, '0')}`,
  idDocument: `SAMPLE-${id.toUpperCase()}`,
  homeAddress: `${id.slice(1)} Example Street, ${country}`,
});
export const contacts: Contact[] = [
  person('c1', 'Signe Halvorsen', 'GUEST', 'Norway', ['Early breakfast', 'Extra beach towels'], 'Travels with two children.'),
  person('c2', 'Lucien Beaumarchand', 'GUEST', 'France', ['Still water', 'Late checkout if possible']),
  person('c3', 'Adaeze Okonjo-Lind', 'GUEST', 'Sweden', ['Vegetarian', 'Feather-free pillows']),
  person('c4', 'Haruto Tanabe', 'GUEST', 'Japan', ['Shellfish allergy', 'Boat trips'], 'Tell the chef about the allergy before every stay.'),
  person('c5', 'Beatriz Ferreira-Holt', 'GUEST', 'Portugal', ['Quiet room', 'Morning yoga']),
  person('c6', 'Jonas Rask', 'GUEST', 'Denmark', ['Road bikes']),
  person('c7', 'Priya Whitcombe-Rao', 'GUEST', 'United Kingdom', ['Vegetarian', 'Cot for a baby']),
  person('c8', 'Elin Lindqvist-Amari', 'GUEST', 'Sweden', ['Private chef']),
  person('c9', 'Rafael Castellanos', 'GUEST', 'Spain', ['Wine tasting']),
  person('c10', 'Tomas Novak-Ellery', 'GUEST', 'Czechia', ['Ground-floor bedroom']),
  person('c11', 'Giulia Santoremo', 'OWNER', 'Italy', [], 'Prefers email. Approves repairs over €500.'),
  person('c12', 'Nikos Varthalis', 'OWNER', 'Greece', []),
  person('c13', 'Celeste Aubrigny', 'BOTH', 'France', ['Garden view'], 'Owns Villa Oleandra and also rents with us.'),
];

const villa = (
  id: string, name: string, place: string, photo: string, address: string, latitude: number, longitude: number,
  bedrooms: number, maxGuests: number, nightlyCents: number, ownerId: string, amenities: string[], description: string, gallery: string[],
): Villa => ({
  id, name, place, photo, address, latitude, longitude, bedrooms, bathrooms: bedrooms, maxGuests, nightlyCents, ownerId,
  ownerName: contacts.find((c) => c.id === ownerId)!.name, amenities, description, gallery: [photo, ...gallery], blocks: [],
});
export const villas: Villa[] = [
  villa('oleandra', 'Villa Oleandra', 'Provence', 'terracotta-patio', 'Chemin des Lauriers, Provence, France', 43.79, 5.36, 5, 10, 98000, 'c13', ['Pool', 'Outdoor kitchen', 'Air conditioning', 'Parking'], 'A low farmhouse with a shaded terrace, terracotta floors and a long pool.', ['stone-courtyard', 'pine-garden']),
  villa('calcara', 'Torre Calcara', 'Puglia', 'stone-villa', 'Contrada Calcara, Puglia, Italy', 40.78, 17.34, 4, 8, 112000, 'c11', ['Pool', 'Sea view', 'Private chef', 'Air conditioning'], 'A restored stone tower house with arched rooms and an outside stair to the roof.', ['stone-courtyard', 'infinity-pool']),
  villa('miramare', 'Villa Miramare', 'Ionian Coast', 'infinity-pool', 'Cape Road, Ionian Coast, Greece', 38.74, 20.68, 3, 6, 134000, 'c12', ['Infinity pool', 'Sea view', 'Boat mooring'], 'Three quiet bedrooms above a bay, with a pool that meets the horizon.', ['white-courtyard-pool', 'sunset-pool']),
  villa('buganvilla', 'Casa Buganvilla', 'Cyclades', 'white-courtyard-pool', 'Hora Path, Cyclades, Greece', 37.08, 25.15, 4, 8, 121000, 'c12', ['Pool', 'Sea view', 'Daily housekeeping'], 'White walls, bright bougainvillea and a sheltered courtyard pool.', ['infinity-pool', 'stone-villa']),
  villa('pineta', 'Villa Pineta', 'Ischia', 'pine-garden', 'Via della Pineta, Ischia, Italy', 40.73, 13.9, 4, 8, 89000, 'c11', ['Thermal pool', 'Garden', 'Air conditioning'], 'A garden house under umbrella pines, close to the thermal springs.', ['sunset-pool', 'terracotta-patio']),
  villa('tramonto', 'Villa Tramonto', 'Umbria', 'sunset-pool', 'Strada del Tramonto, Umbria, Italy', 42.96, 12.62, 6, 12, 142000, 'c11', ['Infinity pool', 'Hot tub', 'Wine cellar', 'Parking'], 'A large family villa facing west, made for long evenings by the pool.', ['tuscan-dusk', 'pine-garden']),
  villa('cipressi', 'Podere dei Cipressi', 'Val d’Orcia', 'cypress-avenue', 'Strada Bianca, Val d’Orcia, Italy', 43.06, 11.6, 5, 10, 105000, 'c11', ['Garden', 'Fireplace', 'Vineyard', 'Parking'], 'A hilltop farmhouse at the end of a cypress avenue.', ['tuscan-dusk', 'stone-courtyard']),
  villa('corte', 'Corte Antica', 'Mallorca', 'stone-courtyard', 'Carrer Antic, Mallorca, Spain', 39.77, 2.71, 3, 6, 76000, 'c13', ['Courtyard', 'Air conditioning', 'Village centre'], 'A townhouse around a stone courtyard, a short walk from the square.', ['terracotta-patio', 'white-courtyard-pool']),
];
villas[7].blocks.push({ id: 'b1', start: day(12), end: day(16), reason: 'Boiler replacement' });
villas[2].blocks.push({ id: 'b2', start: day(20), end: day(24), reason: 'Owner’s stay' });

export interface StoredTrip {
  id: string; ref: string; villaId: string; guestId: string; conciergeId: string; partySize: number;
  start: string; end: string; arrives: string; departs: string; status: TripStatus; notes: string;
  history: { status: TripStatus; at: string; by: string; note?: string }[];
}
const steps: Record<TripStatus, TripStatus[]> = {
  ENQUIRY: ['ENQUIRY'],
  CONFIRMED: ['ENQUIRY', 'CONFIRMED'],
  IN_HOUSE: ['ENQUIRY', 'CONFIRMED', 'IN_HOUSE'],
  COMPLETED: ['ENQUIRY', 'CONFIRMED', 'IN_HOUSE', 'COMPLETED'],
  CANCELLED: ['ENQUIRY', 'CANCELLED'],
};
const trip = (
  number: number, villaId: string, guest: number, partySize: number, start: number, end: number,
  arrives: string, departs: string, status: TripStatus, notes = '',
): StoredTrip => ({
  id: `t${number}`, ref: `SM-${number}`, villaId, guestId: `c${guest}`, conciergeId: number % 2 ? 'u3' : 'u4', partySize,
  start: day(start), end: day(end), arrives, departs, status, notes,
  history: steps[status].map((s) => ({
    status: s, by: s === 'IN_HOUSE' || s === 'COMPLETED' ? 'Ines Corvara' : 'Teo Castellane',
    at: { ENQUIRY: at(Math.min(start, 0) - 40, '10:15'), CONFIRMED: at(Math.min(start, 0) - 34, '14:30'), IN_HOUSE: at(start, arrives), COMPLETED: at(end, departs), CANCELLED: at(Math.min(start, 0) - 12, '11:05') }[s],
    ...(s === 'CANCELLED' && { note: 'Guest changed their plans' }),
  })),
});
export const trips: StoredTrip[] = [
  trip(2041, 'oleandra', 1, 6, -5, 0, '16:00', '10:00', 'IN_HOUSE', 'Two children. Pool fence requested.'),
  trip(2058, 'oleandra', 2, 8, 0, 7, '16:30', '10:00', 'CONFIRMED', 'Arriving in two cars.'),
  trip(2055, 'calcara', 3, 4, 0, 5, '15:00', '11:00', 'CONFIRMED'),
  trip(2060, 'buganvilla', 4, 5, 0, 10, '18:45', '10:30', 'CONFIRMED', 'Shellfish allergy.'),
  trip(2049, 'miramare', 5, 2, -2, 4, '14:00', '11:00', 'IN_HOUSE'),
  trip(2051, 'pineta', 6, 4, -1, 3, '17:00', '10:00', 'IN_HOUSE'),
  trip(2046, 'tramonto', 7, 10, -3, 6, '15:30', '10:00', 'IN_HOUSE', 'Cot needed in the main bedroom.'),
  trip(2039, 'cipressi', 8, 7, -6, 0, '15:00', '11:30', 'IN_HOUSE'),
  trip(2063, 'cipressi', 9, 6, 3, 9, '16:00', '10:00', 'CONFIRMED'),
  trip(2061, 'corte', 10, 3, 1, 6, '16:00', '11:00', 'CONFIRMED'),
  trip(2066, 'calcara', 6, 6, 8, 15, '16:00', '10:00', 'CONFIRMED'),
  trip(2067, 'pineta', 5, 2, 9, 13, '15:00', '10:00', 'ENQUIRY', 'Waiting for flight times.'),
  trip(2068, 'miramare', 1, 6, 12, 19, '16:00', '10:00', 'ENQUIRY'),
  trip(2069, 'oleandra', 13, 4, 14, 21, '16:00', '10:00', 'CONFIRMED'),
  trip(2070, 'tramonto', 4, 8, 18, 28, '17:00', '10:00', 'ENQUIRY'),
  trip(2064, 'buganvilla', 9, 4, 15, 20, '16:00', '10:00', 'CANCELLED'),
  trip(2032, 'calcara', 2, 6, -16, -9, '16:00', '10:00', 'COMPLETED'),
  trip(2030, 'tramonto', 3, 5, -20, -12, '15:00', '10:00', 'COMPLETED'),
  trip(2028, 'corte', 7, 4, -14, -8, '16:00', '11:00', 'COMPLETED'),
];

export const vehicles: Vehicle[] = [
  { id: 'v1', name: 'Cream estate car', type: 'Car', plate: 'SAMPLE 01', seats: 5, inService: true },
  { id: 'v2', name: 'Teal minibus', type: 'Minibus', plate: 'SAMPLE 02', seats: 8, inService: true },
  { id: 'v3', name: 'Harbour launch', type: 'Boat', plate: 'SAMPLE 03', seats: 6, inService: true },
  { id: 'v4', name: 'Garden buggy', type: 'Buggy', plate: 'SAMPLE 04', seats: 4, inService: false },
];
type StoredTransfer = TransferInput & Pick<Transfer, 'id'>;
export const transfers: StoredTransfer[] = [
  { id: 'r1', tripId: 't2041', vehicleId: 'v2', date: day(0), from: '10:15', until: '11:30', pickup: 'Villa Oleandra', dropoff: 'Airport' },
  { id: 'r2', tripId: 't2058', vehicleId: 'v2', date: day(0), from: '15:20', until: '16:30', pickup: 'Airport', dropoff: 'Villa Oleandra' },
  { id: 'r3', tripId: 't2060', vehicleId: 'v3', date: day(0), from: '18:10', until: '18:45', pickup: 'Marina', dropoff: 'Casa Buganvilla' },
  { id: 'r4', tripId: 't2061', vehicleId: 'v1', date: day(1), from: '14:45', until: '16:00', pickup: 'Airport', dropoff: 'Corte Antica' },
  { id: 'r5', tripId: 't2051', vehicleId: 'v1', date: day(3), from: '10:00', until: '11:00', pickup: 'Villa Pineta', dropoff: 'Ferry terminal' },
];

export const feeRules: FeeRule[] = [
  { id: 'f1', name: 'VAT', kind: 'PERCENT', amount: 1000, active: true },
  { id: 'f2', name: 'Tourist tax', kind: 'PER_GUEST_NIGHT', amount: 250, active: true },
  { id: 'f3', name: 'Cleaning', kind: 'PER_STAY', amount: 28000, active: true },
  { id: 'f4', name: 'Pool heating', kind: 'PER_NIGHT', amount: 4500, active: false },
];

type StoredPayment = Omit<Payment, 'tripRef' | 'guestName'>;
export const payments: StoredPayment[] = [
  { id: 'p1', tripId: 't2041', cents: 300000, status: 'SUCCEEDED', reference: 'TEST-8F21', at: at(-39, '10:40'), by: 'Teo Castellane' },
  { id: 'p2', tripId: 't2058', cents: 250000, status: 'SUCCEEDED', reference: 'TEST-91BC', at: at(-20, '15:05'), by: 'Teo Castellane' },
  { id: 'p3', tripId: 't2055', cents: 200000, status: 'DECLINED', reference: 'TEST-97A0', at: at(-6, '09:20'), by: 'Teo Castellane' },
  { id: 'p4', tripId: 't2055', cents: 200000, status: 'SUCCEEDED', reference: 'TEST-97A4', at: at(-6, '09:24'), by: 'Teo Castellane' },
  { id: 'p5', tripId: 't2046', cents: 500000, status: 'SUCCEEDED', reference: 'TEST-7C19', at: at(-30, '12:00'), by: 'Marta Velloni' },
  { id: 'p6', tripId: 't2064', cents: 100000, status: 'REFUNDED', reference: 'TEST-A310', at: at(-13, '16:45'), by: 'Marta Velloni' },
];

export const flags: Flag[] = [
  { key: 'trip-calendar', name: 'Trip calendar', description: 'Every villa and stay, four weeks at a time.', on: true },
  { key: 'villa-map', name: 'Villa map', description: 'Villa locations on Mapbox.', on: true },
  { key: 'transfers', name: 'Transfers and vehicles', description: 'Vehicle list and transfer bookings.', on: true },
  { key: 'payments', name: 'Test payments', description: 'Simulated payments and refunds. No real money moves.', on: true },
  { key: 'crm-sync', name: 'CRM sync', description: 'Copies contacts to a simulated CRM.', on: true },
];

export const tasks: Task[] = [
  { id: 'k1', title: 'Confirm second car for the Beaumarchand party', detail: 'Villa Oleandra', due: '12:00', urgent: true, done: false },
  { id: 'k2', title: 'Turnaround inspection between guests', detail: 'Villa Oleandra', due: '14:00', urgent: true, done: false },
  { id: 'k3', title: 'Chill the welcome wine and set out flowers', detail: 'Torre Calcara', due: '14:30', urgent: false, done: false },
  { id: 'k4', title: 'Send the shellfish allergy note to the chef', detail: 'Casa Buganvilla', due: '16:00', urgent: false, done: false },
  { id: 'k5', title: 'Return the security deposit', detail: 'Podere dei Cipressi', due: '17:00', urgent: false, done: false },
];

export const audit: AuditEntry[] = [
  { id: 'a3', at: at(0, '08:10'), who: 'Teo Castellane', action: 'Updated', subject: 'Trip SM-2058', detail: 'Arrival time 16:00 → 16:30' },
  { id: 'a2', at: at(-1, '17:32'), who: 'Marta Velloni', action: 'Updated', subject: 'Fee rule: Pool heating', detail: 'Active: yes → no' },
  { id: 'a1', at: at(-1, '11:04'), who: 'Teo Castellane', action: 'Created', subject: 'Trip SM-2070', detail: 'Villa Tramonto' },
];
export const crmLog: CrmEntry[] = [
  { id: 'm2', at: at(-1, '18:00'), contactName: 'Haruto Tanabe', result: 'SYNCED', detail: 'Preferences updated' },
  { id: 'm1', at: at(-1, '18:00'), contactName: 'Jonas Rask', result: 'FAILED', detail: 'The CRM did not answer. It will be tried again at the next sync.' },
];
