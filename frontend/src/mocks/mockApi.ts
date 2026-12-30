import type { Api } from '../api';
import { RuleError } from '../api/errors';
import type { Contact, Movement, Payment, Transfer, Trip, User } from '../api/types';
import { addDays, fullDate, nightsBetween, shortDate, staysOverlap, today } from '../lib/dates';
import { euros } from '../lib/money';
import * as db from './data';
import { calculateQuote } from './fees';

/** Stands in for the server in tests and design checks. Changes last until the page is reloaded. */

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const PAGE_SIZE = 10;
let nextNumber = 2071;
const newId = () => crypto.randomUUID();

const need = <T>(item: T | undefined): T => {
  if (!item) throw new RuleError('This record no longer exists.');
  return item;
};
const villaById = (id: string) => need(db.villas.find((v) => v.id === id));
const contactById = (id: string) => need(db.contacts.find((c) => c.id === id));
const tripById = (id: string) => need(db.trips.find((t) => t.id === id));
const vehicleById = (id: string) => need(db.vehicles.find((v) => v.id === id));

const USER_KEY = 'solmare-sample-user';
const currentUser = (): User | null => JSON.parse(sessionStorage.getItem(USER_KEY) ?? 'null');

function record(action: string, subject: string, detail = '') {
  db.audit.unshift({ id: newId(), at: new Date().toISOString(), who: currentUser()?.name ?? 'System', action, subject, detail });
}

/** Add ?state=loading, ?state=error or ?state=empty to an address to review those screens. */
const reviewState = () => new URLSearchParams(window.location.search).get('state');
async function read<T>(make: () => T): Promise<T> {
  if (reviewState() === 'loading') await new Promise(() => {});
  await wait(import.meta.env.MODE === 'test' ? 0 : 280);
  if (reviewState() === 'error') throw new Error('unavailable');
  const result = structuredClone(make());
  return reviewState() === 'empty' && Array.isArray(result) ? ([] as T) : result;
}
async function write<T>(make: () => T): Promise<T> {
  await wait(import.meta.env.MODE === 'test' ? 0 : 350);
  return structuredClone(make());
}

const paidFor = (tripId: string) =>
  db.payments.filter((p) => p.tripId === tripId && p.status === 'SUCCEEDED').reduce((sum, p) => sum + p.cents, 0);

const quoteFor = (villaId: string, start: string, end: string, guests: number) =>
  calculateQuote(villaById(villaId).nightlyCents, nightsBetween(start, end), guests, db.feeRules);

/** Prices are fixed when a trip is saved, so later rule changes do not alter it. */
const savedQuotes = new Map(db.trips.map((t) => [t.id, quoteFor(t.villaId, t.start, t.end, t.partySize)]));
// Sample stays that are finished or under way were paid in full.
for (const t of db.trips.filter((x) => x.status === 'COMPLETED' || x.status === 'IN_HOUSE')) {
  db.payments.push({
    id: `full-${t.id}`, tripId: t.id, cents: savedQuotes.get(t.id)!.totalCents - paidFor(t.id), status: 'SUCCEEDED',
    reference: `TEST-${t.id.slice(1)}`, at: `${addDays(t.start, -7)}T11:00:00`, by: 'Teo Castellane',
  });
}

function toTrip(t: db.StoredTrip): Trip {
  const { id, name, place, photo } = villaById(t.villaId);
  return {
    ...t, villa: { id, name, place, photo }, guestName: contactById(t.guestId).name,
    conciergeName: db.staff.find((s) => s.id === t.conciergeId)?.name ?? 'Unassigned',
    quote: savedQuotes.get(t.id)!, paidCents: paidFor(t.id),
  };
}

const toTransfer = (r: (typeof db.transfers)[number]): Transfer => {
  const trip = toTrip(tripById(r.tripId));
  return { ...r, tripRef: trip.ref, guestName: trip.guestName, vehicleName: vehicleById(r.vehicleId).name };
};
const toPayment = (p: (typeof db.payments)[number]): Payment => {
  const trip = toTrip(tripById(p.tripId));
  return { ...p, tripRef: trip.ref, guestName: trip.guestName };
};

const toContact = (c: Contact): Contact =>
  currentUser()?.role === 'CONCIERGE' ? { ...c, idDocument: null, homeAddress: null } : c;

function checkDates(start: string, end: string) {
  if (nightsBetween(start, end) < 1) throw new RuleError('The departure must be after the arrival.', 'end');
}

/** Explains what is in the way, or returns null when the villa is free. */
function conflict(villaId: string, start: string, end: string, exceptTrip?: string) {
  const villa = villaById(villaId);
  const trip = db.trips.find((t) => t.villaId === villaId && t.id !== exceptTrip && t.status !== 'CANCELLED' && staysOverlap(t, { start, end }));
  if (trip) return `${villa.name} is already booked ${shortDate(trip.start)} to ${fullDate(trip.end)} (${trip.ref}).`;
  const block = villa.blocks.find((b) => staysOverlap(b, { start, end }));
  return block ? `${villa.name} is closed ${shortDate(block.start)} to ${fullDate(block.end)}: ${block.reason}.` : null;
}

const byTime = (a: Movement, b: Movement) => a.time.localeCompare(b.time);
const live = () => db.trips.filter((t) => t.status !== 'CANCELLED');

export const mockApi: Api = {
  async signIn(email, password) {
    await wait(500);
    const user = db.staff.find((u) => u.active && u.email === email.trim().toLowerCase());
    if (!user || password.length < 8) throw new Error('That email and password don’t match. Check both and try again.');
    const signedIn = { id: user.id, name: user.name, email: user.email, role: user.role };
    sessionStorage.setItem(USER_KEY, JSON.stringify(signedIn));
    return signedIn;
  },
  getSession: async () => currentUser(),
  signOut: async () => sessionStorage.removeItem(USER_KEY),
  setPassword: (token, password) => write(() => {
    if (password.length < 12) throw new RuleError('Use at least 12 characters.', 'password');
    if (token !== 'sample-token') throw new RuleError('This link has expired or was already used. Ask an admin for a new one.');
  }),

  getDashboard: () => read(() => {
    const now = today();
    const empty = reviewState() === 'empty';
    const movement = (t: db.StoredTrip, time: string, place: 'pickup' | 'dropoff'): Movement => {
      const trip = toTrip(t);
      const transfer = db.transfers.find((r) => r.tripId === t.id && r.date === now && r[place] === trip.villa.name);
      return {
        tripId: t.id, tripRef: t.ref, guest: trip.guestName, partySize: t.partySize, nights: trip.quote.nights, time, villa: trip.villa,
        transfer: transfer ? `${vehicleById(transfer.vehicleId).name}, ${transfer.from}` : null,
      };
    };
    const all = empty ? [] : live();
    return {
      date: now,
      activeTrips: all.filter((t) => t.start <= now && now < t.end).length,
      arrivals: all.filter((t) => t.start === now).map((t) => movement(t, t.arrives, 'dropoff')).sort(byTime),
      departures: all.filter((t) => t.end === now).map((t) => movement(t, t.departs, 'pickup')).sort(byTime),
      week: db.villas.map(({ id, name, place, photo }) => ({
        villa: { id, name, place, photo },
        booked: Array.from({ length: 7 }, (_, i) => {
          const night = addDays(now, i);
          return all.some((t) => t.villaId === id && t.start <= night && night < t.end);
        }),
      })),
      tasks: empty ? [] : db.tasks,
    };
  }),

  getTasks: () => read(() => db.tasks),
  addTask: (input) => write(() => {
    const task = { ...input, id: newId(), done: false };
    db.tasks.push(task);
    db.tasks.sort((a, b) => a.due.localeCompare(b.due));
    return task;
  }),
  setTaskDone: (id, done) => write(() => { need(db.tasks.find((t) => t.id === id)).done = done; }),

  getTrips: ({ search = '', status = '', villaId = '', page = 1 }) => read(() => {
    const words = search.trim().toLowerCase();
    const found = (reviewState() === 'empty' ? [] : db.trips).map(toTrip)
      .filter((t) => (!status || t.status === status) && (!villaId || t.villa.id === villaId))
      .filter((t) => !words || `${t.ref} ${t.guestName} ${t.villa.name}`.toLowerCase().includes(words))
      .sort((a, b) => b.start.localeCompare(a.start));
    return { items: found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: found.length, pageSize: PAGE_SIZE };
  }),
  getTripsBetween: (start, end) => read(() =>
    live().filter((t) => staysOverlap(t, { start, end })).map(toTrip).sort((a, b) => a.start.localeCompare(b.start))),
  getTrip: (id) => read(() => toTrip(tripById(id))),
  saveTrip: (input, id) => write(() => {
    checkDates(input.start, input.end);
    const villa = villaById(input.villaId);
    if (input.partySize > villa.maxGuests) throw new RuleError(`${villa.name} sleeps up to ${villa.maxGuests} guests.`, 'partySize');
    const problem = conflict(input.villaId, input.start, input.end, id);
    if (problem) throw new RuleError(problem, 'start');
    let trip = id ? tripById(id) : undefined;
    if (trip) Object.assign(trip, input);
    else {
      const number = nextNumber++;
      trip = { ...input, id: `t${number}`, ref: `SM-${number}`, status: 'ENQUIRY', history: [{ status: 'ENQUIRY', at: new Date().toISOString(), by: currentUser()?.name ?? '' }] };
      db.trips.push(trip);
    }
    savedQuotes.set(trip.id, quoteFor(trip.villaId, trip.start, trip.end, trip.partySize));
    record(id ? 'Updated' : 'Created', `Trip ${trip.ref}`, villa.name);
    return toTrip(trip);
  }),
  moveTrip: (id, status, note) => write(() => {
    const trip = tripById(id);
    trip.status = status;
    trip.history.push({ status, at: new Date().toISOString(), by: currentUser()?.name ?? '', ...(note && { note }) });
    record('Changed status', `Trip ${trip.ref}`, status.toLowerCase().replace('_', ' '));
    return toTrip(trip);
  }),
  getQuote: ({ villaId, start, end, partySize }) => read(() => {
    checkDates(start, end);
    return quoteFor(villaId, start, end, partySize);
  }),

  getVillas: () => read(() => db.villas),
  getVilla: (id) => read(() => villaById(id)),
  saveVilla: (input, id) => write(() => {
    const ownerName = contactById(input.ownerId).name;
    let villa = id ? villaById(id) : undefined;
    if (villa) Object.assign(villa, input, { ownerName });
    else {
      villa = { ...input, ownerName, id: newId(), photo: 'tuscan-dusk', gallery: ['tuscan-dusk'], blocks: [] };
      db.villas.push(villa);
    }
    record(id ? 'Updated' : 'Created', `Villa ${villa.name}`);
    return villa;
  }),
  getFreeVillas: (start, end, guests) => read(() => {
    checkDates(start, end);
    return db.villas.filter((v) => v.maxGuests >= guests && !conflict(v.id, start, end));
  }),
  addBlock: (villaId, block) => write(() => {
    checkDates(block.start, block.end);
    const problem = conflict(villaId, block.start, block.end);
    if (problem) throw new RuleError(problem, 'start');
    const villa = villaById(villaId);
    villa.blocks.push({ ...block, id: newId() });
    record('Closed dates', `Villa ${villa.name}`, block.reason);
    return villa;
  }),
  removeBlock: (villaId, blockId) => write(() => {
    const villa = villaById(villaId);
    villa.blocks = villa.blocks.filter((b) => b.id !== blockId);
    record('Reopened dates', `Villa ${villa.name}`);
    return villa;
  }),

  getContacts: (kind, search = '') => read(() => db.contacts
    .filter((c) => (c.kind === kind || c.kind === 'BOTH') && `${c.name} ${c.country} ${c.email}`.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name)).map(toContact)),
  getContact: (id) => read(() => toContact(contactById(id))),
  getContactTrips: (id) => read(() => db.trips.filter((t) => t.guestId === id).map(toTrip).sort((a, b) => b.start.localeCompare(a.start))),
  saveContact: (input, id) => write(() => {
    if (db.contacts.some((c) => c.id !== id && c.email.toLowerCase() === input.email.toLowerCase())) throw new RuleError('Another contact already uses this email.', 'email');
    let contact = id ? contactById(id) : undefined;
    // Concierge staff never receive the private fields, so an empty value must not erase them.
    const { idDocument, homeAddress, ...rest } = input;
    const secret = { ...(idDocument !== null && { idDocument }), ...(homeAddress !== null && { homeAddress }) };
    if (contact) Object.assign(contact, rest, secret);
    else {
      contact = { ...input, id: newId() };
      db.contacts.push(contact);
    }
    record(id ? 'Updated' : 'Created', `Contact ${contact.name}`);
    return toContact(contact);
  }),

  getVehicles: () => read(() => db.vehicles),
  saveVehicle: (input, id) => write(() => {
    if (db.vehicles.some((v) => v.id !== id && v.plate.toLowerCase() === input.plate.toLowerCase())) throw new RuleError('Another vehicle already has this plate.', 'plate');
    let vehicle = id ? vehicleById(id) : undefined;
    if (vehicle) Object.assign(vehicle, input);
    else { vehicle = { ...input, id: newId() }; db.vehicles.push(vehicle); }
    record(id ? 'Updated' : 'Created', `Vehicle ${vehicle.name}`);
    return vehicle;
  }),
  getTransfers: (tripId) => read(() => db.transfers.filter((r) => !tripId || r.tripId === tripId).map(toTransfer)
    .sort((a, b) => `${a.date}${a.from}`.localeCompare(`${b.date}${b.from}`))),
  saveTransfer: (input, id) => write(() => {
    const trip = tripById(input.tripId);
    const vehicle = vehicleById(input.vehicleId);
    if (input.until <= input.from) throw new RuleError('The end must be after the start.', 'until');
    if (input.date < trip.start || input.date > trip.end) throw new RuleError(`Choose a day during the trip, ${shortDate(trip.start)} to ${fullDate(trip.end)}.`, 'date');
    if (vehicle.seats < trip.partySize) throw new RuleError(`${vehicle.name} has ${vehicle.seats} seats, but the party is ${trip.partySize}.`, 'vehicleId');
    const clash = db.transfers.find((r) => r.id !== id && r.vehicleId === input.vehicleId && r.date === input.date && r.from < input.until && input.from < r.until);
    if (clash) throw new RuleError(`${vehicle.name} is already booked ${clash.from} to ${clash.until} that day.`, 'vehicleId');
    let transfer = id ? need(db.transfers.find((r) => r.id === id)) : undefined;
    if (transfer) Object.assign(transfer, input);
    else { transfer = { ...input, id: newId() }; db.transfers.push(transfer); }
    record(id ? 'Updated' : 'Created', `Transfer for ${trip.ref}`, vehicle.name);
    return toTransfer(transfer);
  }),
  removeTransfer: (id) => write(() => {
    const index = db.transfers.findIndex((r) => r.id === id);
    if (index >= 0) { record('Removed', `Transfer for ${tripById(db.transfers[index].tripId).ref}`); db.transfers.splice(index, 1); }
  }),

  getFeeRules: () => read(() => db.feeRules),
  saveFeeRule: (input, id) => write(() => {
    let rule = id ? need(db.feeRules.find((f) => f.id === id)) : undefined;
    if (rule) Object.assign(rule, input);
    else { rule = { ...input, id: newId() }; db.feeRules.push(rule); }
    record(id ? 'Updated' : 'Created', `Fee rule: ${rule.name}`);
    return rule;
  }),
  getPayments: (tripId) => read(() => db.payments.filter((p) => !tripId || p.tripId === tripId).map(toPayment).sort((a, b) => b.at.localeCompare(a.at))),
  takeTestPayment: (tripId, cents, outcome) => write(() => {
    const due = savedQuotes.get(tripId)!.totalCents - paidFor(tripId);
    if (cents < 1 || cents > due) throw new RuleError(`Enter an amount up to ${euros(due)}.`, 'amount');
    const payment = {
      id: newId(), tripId, cents, status: outcome === 'approve' ? 'SUCCEEDED' as const : 'DECLINED' as const,
      reference: `TEST-${newId().slice(0, 4).toUpperCase()}`, at: new Date().toISOString(), by: currentUser()?.name ?? '',
    };
    db.payments.push(payment);
    record(outcome === 'approve' ? 'Took test payment' : 'Test payment declined', `Trip ${tripById(tripId).ref}`, euros(cents));
    return toPayment(payment);
  }),
  refundPayment: (id) => write(() => {
    const payment = need(db.payments.find((p) => p.id === id));
    payment.status = 'REFUNDED';
    record('Refunded test payment', `Trip ${tripById(payment.tripId).ref}`, euros(payment.cents));
    return toPayment(payment);
  }),

  getStaff: () => read(() => db.staff),
  getConcierges: () => read(() => db.staff.filter((s) => s.active && s.role === 'CONCIERGE').map(({ id, name }) => ({ id, name }))),
  saveStaff: (input, id) => write(() => {
    if (db.staff.some((s) => s.id !== id && s.email.toLowerCase() === input.email.toLowerCase())) throw new RuleError('Another account already uses this email.', 'email');
    if (id && id === currentUser()?.id && (!input.active || input.role !== 'ADMIN')) throw new RuleError('You can’t remove your own admin access.', 'role');
    let account = id ? need(db.staff.find((s) => s.id === id)) : undefined;
    if (account) Object.assign(account, input);
    else { account = { ...input, id: newId(), lastSignIn: null, awaitingApproval: false }; db.staff.push(account); }
    record(id ? 'Updated' : 'Created', `Staff account ${account.name}`, account.role.toLowerCase());
    return account;
  }),
  canSignUp: async () => true,
  sendSignUpCode: () => write(() => {}),
  confirmSignUp: (input) => write(() => {
    if (input.code !== '123456') throw new RuleError('This code is wrong or too old. Check it, or ask for a new one.', 'code');
    const account = { id: newId(), name: input.name, email: input.email, role: 'CONCIERGE' as const, active: true, lastSignIn: new Date().toISOString(), awaitingApproval: false };
    db.staff.push(account);
    const signedIn: User = { id: account.id, name: account.name, email: account.email, role: account.role };
    sessionStorage.setItem(USER_KEY, JSON.stringify(signedIn));
    return signedIn;
  }),
  makePasswordLink: () => write(() => 'sample-token'),
  getFlags: () => read(() => db.flags).then((flags) => (flags.length ? flags : structuredClone(db.flags))),
  setFlag: (key, on) => write(() => {
    const flag = need(db.flags.find((f) => f.key === key));
    flag.on = on;
    record(on ? 'Turned on' : 'Turned off', `Feature: ${flag.name}`);
    return db.flags;
  }),
  getAudit: (search = '') => read(() => db.audit.filter((a) => `${a.who} ${a.action} ${a.subject} ${a.detail}`.toLowerCase().includes(search.trim().toLowerCase()))),
  getCrmLog: () => read(() => db.crmLog),
  syncCrm: () => write(() => {
    const now = new Date().toISOString();
    for (const entry of db.crmLog.filter((e) => e.result === 'FAILED')) Object.assign(entry, { result: 'SYNCED', at: now, detail: 'Sent on the second try' });
    db.crmLog.unshift({ id: newId(), at: now, contactName: 'Signe Halvorsen', result: 'SYNCED', detail: 'No changes' });
    record('Ran CRM sync', 'CRM');
    return db.crmLog;
  }),
};
