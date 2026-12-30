export type Role = 'ADMIN' | 'OPERATIONS' | 'CONCIERGE';

export interface User { id: string; name: string; email: string; role: Role }
export interface SignUpInput { email: string; code: string; name: string; password: string }
export interface StaffAccount extends User { active: boolean; lastSignIn: string | null; awaitingApproval: boolean }

export interface VillaRef { id: string; name: string; place: string; photo: string }
export interface Block { id: string; start: string; end: string; reason: string }
export interface Villa extends VillaRef {
  address: string;
  latitude: number;
  longitude: number;
  description: string;
  bedrooms: number;
  bathrooms: number;
  maxGuests: number;
  nightlyCents: number;
  ownerId: string;
  ownerName: string;
  amenities: string[];
  gallery: string[];
  blocks: Block[];
}
export type VillaInput = Omit<Villa, 'id' | 'ownerName' | 'blocks' | 'photo' | 'gallery'>;

export type TripStatus = 'ENQUIRY' | 'CONFIRMED' | 'IN_HOUSE' | 'COMPLETED' | 'CANCELLED';
export interface FeeLine { label: string; detail: string; cents: number }
export interface Quote { nights: number; lines: FeeLine[]; totalCents: number }
export interface Trip {
  id: string;
  ref: string;
  villa: VillaRef;
  guestId: string;
  guestName: string;
  conciergeId: string;
  conciergeName: string;
  partySize: number;
  start: string;
  end: string;
  arrives: string;
  departs: string;
  status: TripStatus;
  notes: string;
  quote: Quote;
  paidCents: number;
  history: { status: TripStatus; at: string; by: string; note?: string }[];
}
export interface TripInput {
  villaId: string;
  guestId: string;
  conciergeId: string;
  partySize: number;
  start: string;
  end: string;
  arrives: string;
  departs: string;
  notes: string;
}
export interface TripFilter { search?: string; status?: string; villaId?: string; page?: number }
export interface Page<T> { items: T[]; total: number; pageSize: number }

export type ContactKind = 'GUEST' | 'OWNER' | 'BOTH';
export interface Contact {
  id: string;
  name: string;
  kind: ContactKind;
  email: string;
  phone: string;
  country: string;
  preferences: string[];
  notes: string;
  /** Null when the signed-in person may not see it. The server leaves it out. */
  idDocument: string | null;
  homeAddress: string | null;
}
export type ContactInput = Omit<Contact, 'id'>;

export interface Vehicle { id: string; name: string; type: string; plate: string; seats: number; inService: boolean }
export type VehicleInput = Omit<Vehicle, 'id'>;
export interface Transfer {
  id: string;
  tripId: string;
  tripRef: string;
  guestName: string;
  vehicleId: string;
  vehicleName: string;
  date: string;
  from: string;
  until: string;
  pickup: string;
  dropoff: string;
}
export type TransferInput = Pick<Transfer, 'tripId' | 'vehicleId' | 'date' | 'from' | 'until' | 'pickup' | 'dropoff'>;

export type FeeKind = 'PERCENT' | 'PER_STAY' | 'PER_NIGHT' | 'PER_GUEST_NIGHT';
/** amount is hundredths: 2200 is 22% for PERCENT and €22.00 for the others. */
export interface FeeRule { id: string; name: string; kind: FeeKind; amount: number; active: boolean }
export type FeeRuleInput = Omit<FeeRule, 'id'>;

export interface Payment {
  id: string;
  tripId: string;
  tripRef: string;
  guestName: string;
  cents: number;
  status: 'SUCCEEDED' | 'DECLINED' | 'REFUNDED';
  reference: string;
  at: string;
  by: string;
}

export type FlagKey = 'trip-calendar' | 'villa-map' | 'transfers' | 'payments' | 'crm-sync';
export interface Flag { key: FlagKey; name: string; description: string; on: boolean }
export interface AuditEntry { id: string; at: string; who: string; action: string; subject: string; detail: string }
export interface CrmEntry { id: string; at: string; contactName: string; result: 'SYNCED' | 'FAILED'; detail: string }

export interface Movement {
  tripId: string;
  tripRef: string;
  guest: string;
  partySize: number;
  nights: number;
  time: string;
  villa: VillaRef;
  transfer: string | null;
}
export interface VillaWeek { villa: VillaRef; /** One entry per night, starting tonight. */ booked: boolean[] }
export interface Task { id: string; title: string; detail: string; due: string; urgent: boolean; done: boolean }
export interface Dashboard {
  /** Local date in ISO form. */
  date: string;
  activeTrips: number;
  arrivals: Movement[];
  departures: Movement[];
  week: VillaWeek[];
  tasks: Task[];
}
