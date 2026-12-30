import type { TripStatus } from '../../api/types';
import { Badge } from '../../components/ui';

export const statusNames: Record<TripStatus, string> = {
  ENQUIRY: 'Enquiry', CONFIRMED: 'Confirmed', IN_HOUSE: 'In house', COMPLETED: 'Completed', CANCELLED: 'Cancelled',
};
const tones = { ENQUIRY: 'warm', CONFIRMED: 'good', IN_HOUSE: 'active', COMPLETED: undefined, CANCELLED: 'bad' } as const;

export const StatusBadge = ({ status }: { status: TripStatus }) => <Badge tone={tones[status]}>{statusNames[status]}</Badge>;
