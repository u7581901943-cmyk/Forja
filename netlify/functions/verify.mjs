// Active subscription only, locked to the first browser that uses it
export default async (req) => {
  const id = new URL(req.url).searchParams.get('session_id') || '';
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return Response.json({ error: 'not configured' }, { status: 500 });
  if (!/^cs_[A-Za-z0-9_]+$/.test(id)) return Response.json({ active: false });
  const stripe = (path, body) => fetch('https://api.stripe.com/v1/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${key}` },
    body: body && new URLSearchParams(body)
  });
  const r = await stripe(`checkout/sessions/${id}?expand[]=subscription`);
  if (r.status === 404) return Response.json({ active: false });
  if (!r.ok) return Response.json({ error: 'stripe' }, { status: 502 });
  const s = await r.json();
  const sub = s.subscription;
  if (s.status !== 'complete' || !['active', 'trialing'].includes(sub?.status)) return Response.json({ active: false });
  const mine = (req.headers.get('cookie') || '').match(/forja_device=([\w-]+)/)?.[1];
  if (sub.metadata?.device) return Response.json({ active: sub.metadata.device === mine });
  const device = crypto.randomUUID();
  const u = await stripe(`subscriptions/${sub.id}`, { 'metadata[device]': device });
  if (!u.ok) return Response.json({ error: 'stripe' }, { status: 502 });
  return Response.json({ active: true }, { headers: {
    'Set-Cookie': `forja_device=${device}; Path=/; Max-Age=34560000; HttpOnly; Secure; SameSite=Lax`
  } });
};
