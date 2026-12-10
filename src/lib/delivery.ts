import type { StoreSettings } from '@/lib/types';
import { formatPKR } from '@/lib/utils';

export type DeliverySettings = Pick<StoreSettings, 'delivery_fee' | 'free_delivery_threshold'>;

export const deliveryEstimate = process.env.NEXT_PUBLIC_DELIVERY_ESTIMATE?.trim() || 'Varies by destination';

export function deliveryFeeSummary(settings: DeliverySettings | null) {
  if (!settings) return 'See the delivery fee at checkout';

  const { delivery_fee, free_delivery_threshold } = settings;
  if (delivery_fee === 0 || free_delivery_threshold === 0) return 'Free';
  const fee = formatPKR(delivery_fee);
  return free_delivery_threshold === null
    ? fee
    : `${fee}. Free on bags of ${formatPKR(free_delivery_threshold)} or more.`;
}
