import 'server-only';
import { SITE_URL } from '@/lib/seo';
import { formatSize } from '@/lib/product-display';
import type { Order } from '@/lib/types';
import { formatPKR } from '@/lib/utils';

type Receipt = Pick<Order,
  'id' | 'customerName' | 'items' | 'subtotal' | 'delivery_fee' |
  'gift_wrap_fee' | 'discount_amount' | 'totalAmount' | 'giftWrap'
>;

type SendResult =
  | { status: 'accepted' | 'unconfigured' }
  | { status: 'failed'; providerStatus?: number };

const emailConfig = () => {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.ORDER_RECEIPT_FROM?.trim();
  const replyTo = process.env.ORDER_RECEIPT_REPLY_TO?.trim();
  return apiKey && from ? { apiKey, from, replyTo } : null;
};

export const isOrderEmailConfigured = () => emailConfig() !== null;

const htmlEscape = (value: string) => value.replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[character] ?? character));

function receiptContent(order: Receipt) {
  const firstName = order.customerName.trim().split(/\s+/)[0];
  const greeting = firstName ? `Thank you, ${firstName}.` : 'Thank you for your order.';
  const url = new URL(`/order-confirmation/${encodeURIComponent(order.id)}`, SITE_URL).href;
  const items = [...(order.items ?? [])]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((item) => `${item.name} · ${formatSize(item.variantSize)} × ${item.quantity} · ${formatPKR(item.price_at_purchase * item.quantity)}`);
  const amounts = [
    `Subtotal: ${formatPKR(order.subtotal)}`,
    ...(order.discount_amount > 0 ? [`Discount: −${formatPKR(order.discount_amount)}`] : []),
    `Delivery: ${order.delivery_fee > 0 ? formatPKR(order.delivery_fee) : 'Free'}`,
    ...(order.giftWrap ? [`Gift wrapping: ${formatPKR(order.gift_wrap_fee)}`] : []),
  ];
  const total = `Amount due on delivery: ${formatPKR(order.totalAmount)}`;
  const summary = 'We received your order. Save this email to view your receipt and check its status.';
  const subject = `Your Aroma Affaire order ${order.id}`;
  const text = [
    greeting, summary, `Order ${order.id}`, ...items,
    '', ...amounts, total, '', `View your receipt and order status: ${url}`,
  ].join('\n');
  const html = [
    '<main style="max-width:580px;margin:auto;padding:24px;color:#1B1214;font-family:Arial,sans-serif">',
    '<p style="color:#651A2B;font-weight:bold">Aroma Affaire</p>',
    `<h1>${htmlEscape(greeting)}</h1><p>${summary}</p>`,
    `<h2>Order ${htmlEscape(order.id)}</h2>`,
    `<ul>${items.map((item) => `<li>${htmlEscape(item)}</li>`).join('')}</ul>`,
    `<p>${amounts.map(htmlEscape).join('<br>')}</p><p><strong>${htmlEscape(total)}</strong></p>`,
    `<p><a href="${htmlEscape(url)}" style="color:#651A2B;font-weight:bold">View receipt and order status</a></p>`,
    '</main>',
  ].join('');
  return { subject, text, html };
}

/** Use the saved order amounts and a server-only email provider. */
export async function sendOrderReceipt(order: Receipt, email: string): Promise<SendResult> {
  const config = emailConfig();
  if (!config) return { status: 'unconfigured' };

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `order-receipt/${order.id}`,
      },
      body: JSON.stringify({
        from: config.from,
        to: [email.trim()],
        ...(config.replyTo ? { reply_to: config.replyTo } : {}),
        ...receiptContent(order),
      }),
      signal: AbortSignal.timeout(5000),
    });
    return response.ok ? { status: 'accepted' } : { status: 'failed', providerStatus: response.status };
  } catch {
    return { status: 'failed' };
  }
}
