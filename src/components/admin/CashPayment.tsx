"use client";

import { useEffect, useState } from 'react';
import { toast } from '@/hooks/use-toast';
import type { Order } from '@/lib/types';
import { formatPKR } from '@/lib/utils';

type Payment = { amount: number; collected_at: string };

export function CashPayment({
  order, updatingStatus, onChange,
}: {
  order: Pick<Order, 'id' | 'status' | 'totalAmount'>;
  updatingStatus: boolean;
  onChange: (orderId: string, collectedAt: string | null) => void;
}) {
  const [payment, setPayment] = useState<Payment | null>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const endpoint = `/api/admin/orders/${encodeURIComponent(order.id)}/cash`;

  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('Cash record unavailable');
        const data = await response.json();
        if (!controller.signal.aborted) setPayment(data.payment);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadFailed(true);
      });
    return () => controller.abort();
  }, [endpoint, loadAttempt]);

  const retry = () => {
    setPayment(undefined);
    setLoadFailed(false);
    setLoadAttempt((attempt) => attempt + 1);
  };

  const save = async (collected: boolean) => {
    if (!collected && !window.confirm('Remove this cash record from the order?')) return;
    setSaving(true);
    try {
      const response = await fetch(endpoint, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ collected, collectedAt: payment?.collected_at }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status === 409) retry();
        throw new Error(data.error ?? 'Could not update the cash record.');
      }
      setPayment(data.payment);
      onChange(order.id, data.payment?.collected_at ?? null);
      toast({ title: collected ? 'Cash receipt recorded' : 'Cash record removed', description: order.id });
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Cash record could not be saved',
        description: error instanceof Error ? error.message : undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card-soft p-5">
      <h3 className="font-semibold">Cash on delivery</h3>
      {loadFailed ? (
        <div className="mt-1 space-y-2">
          <p role="status" className="text-sm text-ink-soft">Cash record unavailable.</p>
          <button type="button" onClick={retry} className="btn-outline btn-sm">Try again</button>
        </div>
      ) : payment === undefined ? (
        <p role="status" className="mt-1 text-sm text-ink-soft">Loading cash record…</p>
      ) : payment ? (
        <>
          <p className="mt-1 font-medium">{formatPKR(payment.amount)} received</p>
          <p className="mt-1 text-sm text-ink-soft">
            Recorded {new Date(payment.collected_at).toLocaleString('en-PK', {
              dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Karachi',
            })}
          </p>
          <button type="button" onClick={() => save(false)} disabled={saving} className="btn-outline btn-sm mt-3">
            {saving ? 'Saving…' : 'Undo cash record'}
          </button>
        </>
      ) : order.totalAmount <= 0 ? (
        <p className="mt-1 text-sm text-ink-soft">No cash due.</p>
      ) : order.status === 'delivered' ? (
        <>
          <p className="mt-1 text-sm text-ink-soft">Record {formatPKR(order.totalAmount)} once you receive it.</p>
          <button type="button" onClick={() => save(true)} disabled={saving || updatingStatus} className="btn-dark btn-sm mt-3">
            {saving ? 'Saving…' : 'Record cash received'}
          </button>
        </>
      ) : (
        <p className="mt-1 text-sm text-ink-soft">Cash can be recorded after delivery.</p>
      )}
    </section>
  );
}
