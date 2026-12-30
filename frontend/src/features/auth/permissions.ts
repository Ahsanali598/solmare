import type { Role, Trip, User } from '../../api/types';

export type Action =
  | 'trips.create' | 'trips.editAny' | 'villas.edit' | 'contacts.edit' | 'contacts.private' | 'vehicles.edit'
  | 'fees.view' | 'fees.edit' | 'payments.list' | 'payments.take' | 'admin';

const allowed: Record<Action, Role[]> = {
  'trips.create': ['ADMIN', 'OPERATIONS'],
  'trips.editAny': ['ADMIN', 'OPERATIONS'],
  'villas.edit': ['ADMIN', 'OPERATIONS'],
  'contacts.edit': ['ADMIN', 'OPERATIONS'],
  'contacts.private': ['ADMIN', 'OPERATIONS'],
  'vehicles.edit': ['ADMIN', 'OPERATIONS'],
  'fees.view': ['ADMIN', 'OPERATIONS'],
  'fees.edit': ['ADMIN'],
  'payments.list': ['ADMIN', 'OPERATIONS'],
  'payments.take': ['ADMIN', 'OPERATIONS'],
  admin: ['ADMIN'],
};

/** Decides what the screen offers. The server makes the same checks and has the final word. */
export const can = (user: Pick<User, 'role'>, action: Action) => allowed[action].includes(user.role);

/** Concierge staff may edit only the trips assigned to them. */
export const canEditTrip = (user: User, trip: Pick<Trip, 'conciergeId'>) => can(user, 'trips.editAny') || trip.conciergeId === user.id;
