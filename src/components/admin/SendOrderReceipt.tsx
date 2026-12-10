'use client';

import { useState } from 'react';
import { Mail } from 'lucide-react';
import { toast } from '@/hooks/use-toast';

export function SendOrderReceipt({ orderId }: { orderId: string }) {
  const [sending, setSending] = useState(false);

  async function send() {
    setSending(true);
    try {
      const response = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/receipt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.error ?? 'Could not send the receipt.');
      }
      toast({ title: 'Receipt accepted by the email service' });
    } catch (error) {
      toast({
        title: 'Receipt email unavailable',
        description: error instanceof Error ? error.message : 'Try again shortly.',
        variant: 'destructive',
      });
    } finally {
      setSending(false);
    }
  }

  return (
    <button type="button" className="btn-outline btn-sm" onClick={send} disabled={sending}>
      <Mail className="h-4 w-4" aria-hidden="true" />
      {sending ? 'Sending…' : 'Send receipt email'}
    </button>
  );
}
