export type Role = 'ADMIN' | 'OPERATIONS' | 'CONCIERGE';

export interface User {
  name: string;
  email: string;
  role: Role;
}

export interface VillaRef {
  id: string;
  name: string;
  place: string;
  photo: string;
}

export interface Movement {
  tripRef: string;
  guest: string;
  partySize: number;
  nights: number;
  time: string;
  villa: VillaRef;
  transfer: string | null;
}

export interface VillaWeek {
  villa: VillaRef;
  /** One entry per night, starting tonight. */
  booked: boolean[];
}

export interface Task {
  id: string;
  title: string;
  detail: string;
  due: string;
  urgent: boolean;
  done: boolean;
}

export interface Dashboard {
  /** Local date in ISO form. */
  date: string;
  activeTrips: number;
  arrivals: Movement[];
  departures: Movement[];
  week: VillaWeek[];
  tasks: Task[];
}
