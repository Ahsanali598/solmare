import type { Api } from '../api';
import type { Movement } from '../api/types';
import { sampleUsers, tasks, trips, villas, type SampleTrip } from './data';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const villaById = (id: string) => villas.find((v) => v.id === id)!;

const movement = (trip: SampleTrip, time: string): Movement => ({
  tripRef: trip.ref,
  guest: trip.guest,
  partySize: trip.partySize,
  nights: trip.end - trip.start,
  time,
  villa: villaById(trip.villaId),
  transfer: trip.transfer,
});

const byTime = (a: Movement, b: Movement) => a.time.localeCompare(b.time);

/** The departure day is not a booked night, so a new guest can arrive the same day. */
const isBooked = (villaId: string, night: number) =>
  trips.some((t) => t.villaId === villaId && t.start <= night && night < t.end);

const localIsoDate = (d: Date) =>
  [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');

/** Add ?state=loading, ?state=error or ?state=empty to the address to review those screens. */
const reviewState = () => new URLSearchParams(window.location.search).get('state');

export const mockApi: Api = {
  async signIn(email, password) {
    await wait(500);
    const user = sampleUsers.find((u) => u.email === email.trim().toLowerCase());
    if (!user || password.length < 8) throw new Error('That email and password don’t match. Check both and try again.');
    return user;
  },

  async getDashboard() {
    const state = reviewState();
    if (state === 'loading') await new Promise(() => {});
    await wait(450);
    if (state === 'error') throw new Error('unavailable');
    const empty = state === 'empty';
    return {
      date: localIsoDate(new Date()),
      activeTrips: empty ? 0 : trips.filter((t) => t.start <= 0 && 0 < t.end).length,
      arrivals: empty ? [] : trips.filter((t) => t.start === 0).map((t) => movement(t, t.arrives)).sort(byTime),
      departures: empty ? [] : trips.filter((t) => t.end === 0).map((t) => movement(t, t.departs)).sort(byTime),
      week: villas.map((villa) => ({
        villa,
        booked: Array.from({ length: 7 }, (_, night) => !empty && isBooked(villa.id, night)),
      })),
      tasks: empty ? [] : tasks.map((t) => ({ ...t })),
    };
  },

  async setTaskDone(id, done) {
    await wait(150);
    const task = tasks.find((t) => t.id === id);
    if (task) task.done = done;
  },
};
