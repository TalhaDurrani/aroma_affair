import type { OrderStatus } from '@/lib/types';
import type { GlassOption } from '@/components/ui/glass-select';
import { cn } from '@/lib/utils';

export const STATUS: Record<OrderStatus, { label: string; pill: string; dot: string; hint: string }> = {
  pending: { label: 'New', pill: 'bg-amber-50 text-amber-800', dot: 'bg-amber-500', hint: 'Call the customer to confirm' },
  confirmed_via_call: { label: 'Confirmed', pill: 'bg-sky-50 text-sky-800', dot: 'bg-sky-500', hint: 'Pack and hand to the courier' },
  shipped: { label: 'Shipped', pill: 'bg-violet-50 text-violet-800', dot: 'bg-violet-500', hint: 'On its way' },
  delivered: { label: 'Delivered', pill: 'bg-emerald-50 text-emerald-800', dot: 'bg-emerald-500', hint: 'The customer received the order' },
  returned: { label: 'Returned', pill: 'bg-orange-50 text-orange-800', dot: 'bg-orange-500', hint: 'Came back to us' },
  cancelled: { label: 'Cancelled', pill: 'bg-blush text-velvet', dot: 'bg-rose', hint: 'Will not be sent' },
};

export const STATUS_ORDER: OrderStatus[] = ['pending', 'confirmed_via_call', 'shipped', 'delivered', 'returned', 'cancelled'];

export const STATUS_OPTIONS: GlassOption<OrderStatus>[] = STATUS_ORDER.map((s) => ({
  value: s,
  label: STATUS[s].label,
  dot: STATUS[s].dot,
  hint: STATUS[s].hint,
}));

/** The usual next step, offered as a one-tap button. */
export const NEXT_STEP: Partial<Record<OrderStatus, { to: OrderStatus; label: string }>> = {
  pending: { to: 'confirmed_via_call', label: 'Mark confirmed' },
  confirmed_via_call: { to: 'shipped', label: 'Mark shipped' },
  shipped: { to: 'delivered', label: 'Mark delivered' },
};

export function StatusPill({ status, className }: { status: OrderStatus; className?: string }) {
  const s = STATUS[status] ?? STATUS.pending;
  return (
    <span className={cn('inline-flex items-center gap-1.5 h-7 px-3 rounded-full text-xs font-semibold whitespace-nowrap', s.pill, className)}>
      <span className={cn('w-1.5 h-1.5 rounded-full', s.dot)} aria-hidden="true" />
      {s.label}
    </span>
  );
}

export function shortDate(iso?: string) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
