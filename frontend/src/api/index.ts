import { restApi } from './restApi';
import type {
  AuditEntry, Block, Contact, ContactInput, CrmEntry, Dashboard, FeeRule, FeeRuleInput, Flag, FlagKey, Page, Payment, Quote, Role,
  StaffAccount, Task, Transfer, TransferInput, Trip, TripFilter, TripInput, TripStatus, User, Vehicle, VehicleInput, Villa, VillaInput,
} from './types';

/** What the screens need from the server. */
export interface Api {
  /** Null when nobody is signed in. */
  getSession(): Promise<User | null>;
  signIn(email: string, password: string): Promise<User>;
  signOut(): Promise<void>;
  setPassword(token: string, password: string): Promise<void>;
  /** False when the server has no email account to send codes from. */
  canSignUp(): Promise<boolean>;
  sendSignUpCode(email: string): Promise<void>;
  /** An admin must still approve the account. */
  confirmSignUp(input: { email: string; code: string; name: string; password: string }): Promise<void>;
  getDashboard(): Promise<Dashboard>;

  getTasks(): Promise<Task[]>;
  addTask(input: Pick<Task, 'title' | 'detail' | 'due' | 'urgent'>): Promise<Task>;
  setTaskDone(id: string, done: boolean): Promise<void>;

  getTrips(filter: TripFilter): Promise<Page<Trip>>;
  getTripsBetween(start: string, end: string): Promise<Trip[]>;
  getTrip(id: string): Promise<Trip>;
  /** Without an id the trip is created. */
  saveTrip(input: TripInput, id?: string): Promise<Trip>;
  moveTrip(id: string, status: TripStatus, note?: string): Promise<Trip>;
  getQuote(input: Pick<TripInput, 'villaId' | 'start' | 'end' | 'partySize'>): Promise<Quote>;

  getVillas(): Promise<Villa[]>;
  getVilla(id: string): Promise<Villa>;
  saveVilla(input: VillaInput, id?: string): Promise<Villa>;
  getFreeVillas(start: string, end: string, guests: number): Promise<Villa[]>;
  addBlock(villaId: string, block: Omit<Block, 'id'>): Promise<Villa>;
  removeBlock(villaId: string, blockId: string): Promise<Villa>;

  getContacts(kind: 'GUEST' | 'OWNER', search?: string): Promise<Contact[]>;
  getContact(id: string): Promise<Contact>;
  getContactTrips(id: string): Promise<Trip[]>;
  saveContact(input: ContactInput, id?: string): Promise<Contact>;

  getVehicles(): Promise<Vehicle[]>;
  saveVehicle(input: VehicleInput, id?: string): Promise<Vehicle>;
  getTransfers(tripId?: string): Promise<Transfer[]>;
  saveTransfer(input: TransferInput, id?: string): Promise<Transfer>;
  removeTransfer(id: string): Promise<void>;

  getFeeRules(): Promise<FeeRule[]>;
  saveFeeRule(input: FeeRuleInput, id?: string): Promise<FeeRule>;
  getPayments(tripId?: string): Promise<Payment[]>;
  takeTestPayment(tripId: string, cents: number, outcome: 'approve' | 'decline'): Promise<Payment>;
  refundPayment(id: string): Promise<Payment>;

  getStaff(): Promise<StaffAccount[]>;
  /** People trips can be assigned to. Every role may read this short list. */
  getConcierges(): Promise<Pick<User, 'id' | 'name'>[]>;
  saveStaff(input: { name: string; email: string; role: Role; active: boolean }, id?: string): Promise<StaffAccount>;
  /** A one-time code for choosing a password. */
  makePasswordLink(staffId: string): Promise<string>;
  getFlags(): Promise<Flag[]>;
  setFlag(key: FlagKey, on: boolean): Promise<Flag[]>;
  getAudit(search?: string): Promise<AuditEntry[]>;
  getCrmLog(): Promise<CrmEntry[]>;
  syncCrm(): Promise<CrmEntry[]>;
}

/** Sample mode runs without a server, for tests and design checks. Other builds leave the sample data out. */
export const sampleMode = import.meta.env.MODE === 'sample' || import.meta.env.MODE === 'test';
export const api: Api = import.meta.env.MODE === 'sample' || import.meta.env.MODE === 'test' ? (await import('../mocks/mockApi')).mockApi : restApi;
