import { loadStripe, type Stripe } from '@stripe/stripe-js';
import type { Card } from './luhn';
import { classify, type Recognition } from './recognize';

export type GatewayKind = 'stripe' | 'paypal';
export type Outcome = {
  status: 'approved' | 'declined' | 'review' | 'error';
  code: string | null;
  recognition: Recognition;
  latencyMs: number;
};

export const GATEWAYS: { kind: GatewayKind; label: string }[] = [
  { kind: 'stripe', label: 'Stripe' },
  { kind: 'paypal', label: 'PayPal' },
];

const PK_STORAGE = 'pulse.stripe.pk';
let stripePromise: Promise<Stripe | null> | null = null;
let loadedKey = '';

export function getStripeKey(): string {
  if (typeof window === 'undefined') return '';
  return window.localStorage.getItem(PK_STORAGE) ?? '';
}

export function setStripeKey(value: string): void {
  window.localStorage.setItem(PK_STORAGE, value.trim());
  stripePromise = null;
  loadedKey = '';
}

function stripeClient(): Promise<Stripe | null> {
  const key = getStripeKey();
  if (!key) return Promise.resolve(null);
  if (!stripePromise || loadedKey !== key) {
    loadedKey = key;
    stripePromise = loadStripe(key);
  }
  return stripePromise;
}

function pack(status: Outcome['status'], code: string | null, latencyMs: number): Outcome {
  return { status, code, recognition: classify(code, status), latencyMs };
}

async function runStripe(card: Card): Promise<Outcome> {
  const stripe = await stripeClient();
  if (!stripe) return pack('error', 'missing_publishable_key', 0);

  const started = performance.now();
  const { error, paymentMethod } = await stripe.createPaymentMethod({
    type: 'card',
    card: { number: card.number, exp_month: card.expMonth, exp_year: card.expYear, cvc: card.cvc },
    billing_details: { address: { postal_code: '01310-100', country: 'BR' } },
  } as any);
  const latencyMs = Math.round(performance.now() - started);

  if (paymentMethod) {
    const cvc = paymentMethod.card?.checks?.cvc_check ?? null;
    if (cvc === 'pass' || cvc === null) return pack('approved', null, latencyMs);
    if (cvc === 'unchecked' || cvc === 'unavailable') return pack('review', cvc, latencyMs);
    return pack('declined', cvc, latencyMs);
  }
  return pack('declined', error?.decline_code ?? error?.code ?? 'unknown', latencyMs);
}

async function runPayPal(card: Card): Promise<Outcome> {
  const started = performance.now();
  try {
    const response = await fetch('/api/paypal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(card),
    });
    if (response.status === 404) return pack('error', 'missing_endpoint', 0);
    const payload = (await response.json()) as { status: Outcome['status']; code: string | null };
    return pack(payload.status, payload.code, Math.round(performance.now() - started));
  } catch {
    return pack('error', 'server_error', Math.round(performance.now() - started));
  }
}

export async function runGateway(kind: GatewayKind, card: Card): Promise<Outcome> {
  if (kind === 'paypal') return runPayPal(card);
  return runStripe(card);
}
