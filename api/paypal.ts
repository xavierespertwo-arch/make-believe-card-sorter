type Card = { number: string; expMonth: number; expYear: number; cvc: string };

let cached: { token: string; expiresAt: number } | null = null;

async function accessToken(base: string, id: string, secret: string): Promise<string> {
  if (cached && cached.expiresAt > Date.now()) return cached.token;
  const response = await fetch(`${base}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${btoa(`${id}:${secret}`)}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  if (!response.ok) throw new Error(`token ${response.status}`);
  const payload = (await response.json()) as { access_token: string; expires_in: number };
  cached = { token: payload.access_token, expiresAt: Date.now() + (payload.expires_in - 60) * 1000 };
  return cached.token;
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.status(405).json({ status: 'error', code: 'method_not_allowed' });
    return;
  }

  const id = process.env.PAYPAL_CLIENT_ID;
  const secret = process.env.PAYPAL_SECRET;
  if (!id || !secret) {
    res.status(200).json({ status: 'error', code: 'missing_credentials' });
    return;
  }

  const base = process.env.PAYPAL_BASE ?? 'https://api-m.paypal.com';
  const card = req.body as Card;

  try {
    const token = await accessToken(base, id, secret);
    const response = await fetch(`${base}/v2/checkout/orders`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'PayPal-Request-Id': crypto.randomUUID(),
      },
      body: JSON.stringify({
        intent: 'AUTHORIZE',
        purchase_units: [{ amount: { currency_code: 'BRL', value: '1.00' } }],
        payment_source: {
          card: {
            number: card.number,
            expiry: `${2000 + card.expYear}-${String(card.expMonth).padStart(2, '0')}`,
            security_code: card.cvc,
            name: 'PULSE LAB',
            billing_address: {
              address_line_1: 'Av Paulista 1000',
              admin_area_2: 'Sao Paulo',
              postal_code: '01310-100',
              country_code: 'BR',
            },
          },
        },
      }),
    });

    if (response.status === 200 || response.status === 201) {
      const order = (await response.json()) as {
        purchase_units?: { payments?: { authorizations?: { id: string }[] } }[];
      };
      const authorizationId = order.purchase_units?.[0]?.payments?.authorizations?.[0]?.id;
      if (authorizationId) {
        fetch(`${base}/v2/payments/authorizations/${authorizationId}/void`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        }).catch(() => {});
      }
      res.status(200).json({ status: 'approved', code: null });
      return;
    }

    const failure = (await response.json().catch(() => ({}))) as { details?: { issue?: string }[] };
    res.status(200).json({
      status: 'declined',
      code: failure.details?.[0]?.issue ?? `http_${response.status}`,
    });
  } catch {
    res.status(200).json({ status: 'error', code: 'server_error' });
  }
}
