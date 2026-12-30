import {
  BadgeEuro, Building2, CalendarDays, CalendarRange, CarFront, CreditCard, History, House, ListChecks,
  Luggage, MapPinned, Plus, RefreshCw, Route, ToggleLeft, UserRound, UsersRound, type LucideIcon,
} from 'lucide-react';
import type { Role } from '../api/types';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  /** Roles that see the link. Hiding it is a courtesy: the server enforces access. */
  roles?: Role[];
}

export interface NavSection {
  label: string;
  items: NavItem[];
  roles?: Role[];
}

const tripCreators: Role[] = ['ADMIN', 'OPERATIONS'];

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
      { label: 'Calendar', to: '/trips/calendar', icon: CalendarDays },
      { label: 'New trip', to: '/trips/new', icon: Plus, roles: tripCreators },
    ],
  },
  {
    label: 'Villas',
    items: [
      { label: 'All villas', to: '/villas', icon: Building2 },
      { label: 'Availability', to: '/villas/availability', icon: CalendarRange },
      { label: 'Map', to: '/villas/map', icon: MapPinned },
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
      { label: 'Transfers', to: '/transfers', icon: Route },
      { label: 'Vehicles', to: '/vehicles', icon: CarFront },
    ],
  },
  {
    label: 'Finance',
    roles: ['ADMIN', 'OPERATIONS'],
    items: [
      { label: 'Payments', to: '/payments', icon: CreditCard },
      { label: 'Taxes and fees', to: '/fees', icon: BadgeEuro },
    ],
  },
  {
    label: 'Administration',
    roles: ['ADMIN'],
    items: [
      { label: 'Staff accounts', to: '/admin/users', icon: UsersRound },
      { label: 'Feature flags', to: '/admin/flags', icon: ToggleLeft },
      { label: 'CRM sync', to: '/admin/crm', icon: RefreshCw },
      { label: 'Audit log', to: '/admin/audit', icon: History },
    ],
  },
];

const allows = (role: Role) => ({ roles }: { roles?: Role[] }) => !roles || roles.includes(role);

export const canCreateTrips = (role: Role) => tripCreators.includes(role);

export const sectionsFor = (role: Role) =>
  sections.filter(allows(role)).map((s) => ({ ...s, items: s.items.filter(allows(role)) }));

export const labelFor = (path: string) =>
  sections.flatMap((s) => s.items).find((item) => item.to === path)?.label;

export const quickLinks = [
  { label: 'Dashboard', to: '/' },
  { label: 'Trips', to: '/trips' },
  { label: 'Calendar', to: '/trips/calendar' },
  { label: 'Villas', to: '/villas' },
];

export const roleNames: Record<Role, string> = { ADMIN: 'Admin', OPERATIONS: 'Operations', CONCIERGE: 'Concierge' };
