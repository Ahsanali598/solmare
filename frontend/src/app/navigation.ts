import {
  BadgeEuro, Building2, CalendarDays, CalendarRange, CarFront, CreditCard, History, House, ListChecks,
  Luggage, MapPinned, Plus, RefreshCw, Route, ToggleLeft, UserRound, UsersRound, type LucideIcon,
} from 'lucide-react';
import type { FlagKey, Role } from '../api/types';
import { can, type Action } from '../features/auth/permissions';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  /** Needed to see the link. Hiding it is a courtesy: the server enforces access. */
  action?: Action;
  /** Feature that must be on. */
  flag?: FlagKey;
}

export interface NavSection {
  label: string;
  items: NavItem[];
}

const sections: NavSection[] = [
  {
    label: 'Today',
    items: [
      { label: 'Dashboard', to: '/', icon: House },
      { label: 'Tasks', to: '/tasks', icon: ListChecks },
    ],
  },
  {
    label: 'Trips',
    items: [
      { label: 'All trips', to: '/trips', icon: Luggage },
      { label: 'Calendar', to: '/trips/calendar', icon: CalendarDays, flag: 'trip-calendar' },
      { label: 'New trip', to: '/trips/new', icon: Plus, action: 'trips.create' },
    ],
  },
  {
    label: 'Villas',
    items: [
      { label: 'All villas', to: '/villas', icon: Building2 },
      { label: 'Availability', to: '/villas/availability', icon: CalendarRange },
      { label: 'Map', to: '/villas/map', icon: MapPinned, flag: 'villa-map' },
    ],
  },
  {
    label: 'People',
    items: [
      { label: 'Guests', to: '/contacts/guests', icon: UsersRound },
      { label: 'Owners', to: '/contacts/owners', icon: UserRound },
    ],
  },
  {
    label: 'Transport',
    items: [
      { label: 'Transfers', to: '/transfers', icon: Route, flag: 'transfers' },
      { label: 'Vehicles', to: '/vehicles', icon: CarFront, flag: 'transfers' },
    ],
  },
  {
    label: 'Finance',
    items: [
      { label: 'Payments', to: '/payments', icon: CreditCard, action: 'payments.list', flag: 'payments' },
      { label: 'Taxes and fees', to: '/fees', icon: BadgeEuro, action: 'fees.view' },
    ],
  },
  {
    label: 'Administration',
    items: [
      { label: 'Staff accounts', to: '/admin/users', icon: UsersRound, action: 'admin' },
      { label: 'Feature flags', to: '/admin/flags', icon: ToggleLeft, action: 'admin' },
      { label: 'CRM sync', to: '/admin/crm', icon: RefreshCw, action: 'admin', flag: 'crm-sync' },
      { label: 'Audit log', to: '/admin/audit', icon: History, action: 'admin' },
    ],
  },
];

type IsOn = (flag: FlagKey) => boolean;
const visible = (role: Role, isOn: IsOn) => ({ action, flag }: Pick<NavItem, 'action' | 'flag'>) =>
  (!action || can({ role }, action)) && (!flag || isOn(flag));

/** The menu for one person: links they may use, without empty sections. */
export const sectionsFor = (role: Role, isOn: IsOn) =>
  sections.map((s) => ({ ...s, items: s.items.filter(visible(role, isOn)) })).filter((s) => s.items.length > 0);

const quickLinks: Pick<NavItem, 'label' | 'to' | 'flag' | 'action'>[] = [
  { label: 'Dashboard', to: '/' },
  { label: 'Trips', to: '/trips' },
  { label: 'Calendar', to: '/trips/calendar', flag: 'trip-calendar' },
  { label: 'Villas', to: '/villas' },
];
export const quickLinksFor = (role: Role, isOn: IsOn) => quickLinks.filter(visible(role, isOn));

export const roleNames: Record<Role, string> = { ADMIN: 'Admin', OPERATIONS: 'Operations', CONCIERGE: 'Concierge' };
