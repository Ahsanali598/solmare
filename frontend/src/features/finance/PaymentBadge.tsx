import type { Payment } from '../../api/types';
import { Badge } from '../../components/ui';

const looks = { SUCCEEDED: ['Paid', 'good'], DECLINED: ['Declined', 'bad'], REFUNDED: ['Refunded', 'warm'] } as const;
export const PaymentBadge = ({ status }: { status: Payment['status'] }) => <Badge tone={looks[status][1]}>{looks[status][0]}</Badge>;
