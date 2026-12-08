export const BRAND_RULES: Record<string, RegExp> = {
  visa: /^4/,
  mastercard: /^(5[1-5]|2(22[1-9]|2[3-9]|[3-6]\d|7[01]|720))/,
  elo: /^(4011|4312|4389|5041|5066|5067|509|6277|6362|6363|650|6516|6550)/,
  hipercard: /^(606282|3841)/,
  amex: /^3[47]/,
  diners: /^3(0[0-5]|[68])/,
};

export const BRAND_LENGTH: Record<string, number> = {
  visa: 16, mastercard: 16, elo: 16, hipercard: 16, amex: 15, diners: 14,
};

export type Card = { number: string; expMonth: number; expYear: number; cvc: string };

export function detectBrand(number: string): string | null {
  for (const [brand, rule] of Object.entries(BRAND_RULES)) if (rule.test(number)) return brand;
  return null;
}

export function luhnValid(number: string): boolean {
  let total = 0;
  let double = false;
  for (let i = number.length - 1; i >= 0; i -= 1) {
    let digit = number.charCodeAt(i) - 48;
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    total += digit;
    double = !double;
  }
  return total % 10 === 0;
}

export function checkDigit(partial: string): number {
  let total = 0;
  let double = true;
  for (let i = partial.length - 1; i >= 0; i -= 1) {
    let digit = partial.charCodeAt(i) - 48;
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    total += digit;
    double = !double;
  }
  return (10 - (total % 10)) % 10;
}

function digits(count: number): string {
  let out = '';
  while (out.length < count) out += String(Math.floor(Math.random() * 10));
  return out;
}

export function generateCard(bin: string, brand: string): Card {
  const length = BRAND_LENGTH[brand] ?? 16;
  let body = bin;
  while (body.length < length - 1) body += String(Math.floor(Math.random() * 10));
  const expiry = new Date();
  expiry.setMonth(expiry.getMonth() + 1 + Math.floor(Math.random() * 60));
  return {
    number: body + String(checkDigit(body)),
    expMonth: expiry.getMonth() + 1,
    expYear: expiry.getFullYear() % 100,
    cvc: digits(brand === 'amex' ? 4 : 3),
  };
}

export function maskCard(number: string): string {
  return `${number.slice(0, 6)}••••${number.slice(-4)}`;
}
