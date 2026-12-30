import type { Task, User, VillaRef } from '../api/types';

/** Invented sample data. No real guests, staff or villas. */

export const sampleUsers: User[] = [
  { name: 'Marta Velloni', email: 'admin@solmare.example', role: 'ADMIN' },
  { name: 'Teo Castellane', email: 'operations@solmare.example', role: 'OPERATIONS' },
  { name: 'Ines Corvara', email: 'concierge@solmare.example', role: 'CONCIERGE' },
];

const villa = (id: string, name: string, place: string, photo: string): VillaRef => ({ id, name, place, photo });

export const villas: VillaRef[] = [
  villa('oleandra', 'Villa Oleandra', 'Provence', 'terracotta-patio'),
  villa('calcara', 'Torre Calcara', 'Puglia', 'stone-villa'),
  villa('miramare', 'Villa Miramare', 'Ionian Coast', 'infinity-pool'),
  villa('buganvilla', 'Casa Buganvilla', 'Cyclades', 'white-courtyard-pool'),
  villa('pineta', 'Villa Pineta', 'Ischia', 'pine-garden'),
  villa('tramonto', 'Villa Tramonto', 'Umbria', 'sunset-pool'),
  villa('cipressi', 'Podere dei Cipressi', 'Val d’Orcia', 'cypress-avenue'),
  villa('corte', 'Corte Antica', 'Mallorca', 'stone-courtyard'),
];

export interface SampleTrip {
  ref: string;
  villaId: string;
  guest: string;
  partySize: number;
  /** Days from today, so the sample always looks current. The last day is the departure day. */
  start: number;
  end: number;
  arrives: string;
  departs: string;
  transfer: string | null;
}

const trip = (
  ref: string, villaId: string, guest: string, partySize: number,
  start: number, end: number, arrives: string, departs: string, transfer: string | null,
): SampleTrip => ({ ref, villaId, guest, partySize, start, end, arrives, departs, transfer });

export const trips: SampleTrip[] = [
  trip('SM-2041', 'oleandra', 'Halvorsen family', 6, -5, 0, '16:00', '10:00', 'Car to the airport, 10:15'),
  trip('SM-2058', 'oleandra', 'Beaumarchand party', 8, 0, 7, '16:30', '10:00', 'Two cars from the airport, 15:20'),
  trip('SM-2055', 'calcara', 'Okonjo-Lind', 4, 0, 5, '15:00', '11:00', null),
  trip('SM-2060', 'buganvilla', 'Tanabe family', 5, 0, 10, '18:45', '10:30', 'Boat from the marina, 18:10'),
  trip('SM-2049', 'miramare', 'Dr. Ferreira-Holt', 2, -2, 4, '14:00', '11:00', null),
  trip('SM-2051', 'pineta', 'Rask & Moreau', 4, -1, 3, '17:00', '10:00', null),
  trip('SM-2046', 'tramonto', 'Whitcombe-Rao', 10, -3, 6, '15:30', '10:00', null),
  trip('SM-2039', 'cipressi', 'Lindqvist-Amari', 7, -6, 0, '15:00', '11:30', null),
  trip('SM-2063', 'cipressi', 'Castellanos party', 6, 3, 9, '16:00', '10:00', null),
  trip('SM-2061', 'corte', 'Novak-Ellery', 3, 1, 6, '16:00', '11:00', null),
];

export const tasks: Task[] = [
  { id: 't1', title: 'Confirm second car for the Beaumarchand party', detail: 'Villa Oleandra', due: '12:00', urgent: true, done: false },
  { id: 't2', title: 'Turnaround inspection between guests', detail: 'Villa Oleandra', due: '14:00', urgent: true, done: false },
  { id: 't3', title: 'Chill the welcome wine and set out flowers', detail: 'Torre Calcara', due: '14:30', urgent: false, done: false },
  { id: 't4', title: 'Send the shellfish allergy note to the chef', detail: 'Casa Buganvilla', due: '16:00', urgent: false, done: false },
  { id: 't5', title: 'Return the security deposit', detail: 'Podere dei Cipressi', due: '17:00', urgent: false, done: false },
];
