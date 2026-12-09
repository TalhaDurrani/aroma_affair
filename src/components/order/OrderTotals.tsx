import { formatPKR } from '@/lib/utils';
import type { Order } from '@/lib/types';

/**
 * Price breakdown of a placed order, using the amounts stored on the
 * order (what was actually charged), never current settings.
 */
export function OrderTotals({
  order,
  totalLabel = 'Total',
}: {
  order: Pick<
    Order,
    'subtotal' | 'delivery_fee' | 'gift_wrap_fee' | 'discount_amount' | 'totalAmount' | 'coupon_code' | 'giftWrap'
  >;
  totalLabel?: string;
}) {
  return (
    <div className="space-y-2 text-sm">
      <div className="flex justify-between text-muted-foreground">
        <span>Subtotal</span>
        <span>{formatPKR(order.subtotal)}</span>
      </div>
      {order.discount_amount > 0 && (
        <div className="flex justify-between text-muted-foreground">
          <span>Discount{order.coupon_code ? ` (${order.coupon_code})` : ''}</span>
          <span>-{formatPKR(order.discount_amount)}</span>
        </div>
      )}
      <div className="flex justify-between text-muted-foreground">
        <span>Delivery</span>
        <span>{order.delivery_fee > 0 ? formatPKR(order.delivery_fee) : 'Free'}</span>
      </div>
      {order.giftWrap && (
        <div className="flex justify-between text-muted-foreground">
          <span>Gift wrapping</span>
          <span>{formatPKR(order.gift_wrap_fee ?? 0)}</span>
        </div>
      )}
      <div className="flex justify-between text-lg font-bold pt-2 border-t border-primary/10">
        <span>{totalLabel}</span>
        <span className="text-primary">{formatPKR(order.totalAmount)}</span>
      </div>
    </div>
  );
}
