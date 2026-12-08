export type Recognition = 'approved' | 'recognized' | 'unrecognized' | 'unknown';

const RECOGNIZED = new Set([
  'expired_card', 'card_expired', 'incorrect_cvc', 'invalid_security_code',
  'insufficient_funds', 'do_not_honor', 'generic_decline', 'card_declined',
  'transaction_not_allowed', 'issuer_decline', 'transaction_refused',
  'incorrect_address', 'invalid_account', 'instrument_declined',
]);

const UNRECOGNIZED = new Set([
  'invalid_number', 'incorrect_number', 'card_not_supported',
  'unsupported_card', 'invalid_expiry_month', 'invalid_expiry_year',
  'invalid_expiry', 'http_400', 'http_404',
]);

export function classify(code: string | null, status: string): Recognition {
  if (status === 'approved') return 'approved';
  if (!code) return 'unknown';
  const normalized = code.toLowerCase();
  if (UNRECOGNIZED.has(normalized)) return 'unrecognized';
  if (RECOGNIZED.has(normalized)) return 'recognized';
  return 'unknown';
}
