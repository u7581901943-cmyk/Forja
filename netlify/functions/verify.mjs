// Checks with Stripe that a checkout belongs to an active subscription
export default async (req) => {
  const id = new URL(req.url).searchParams.get('session_id') || '';
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return Response.json({ error: 'not configured' }, { status: 500 });
  if (!/^cs_[A-Za-z0-9_]+$/.test(id)) return Response.json({ active: false });
  const r = await fetch(`https://api.stripe.com/v1/checkout/sessions/${id}?expand[]=subscription`, {
    headers: { Authorization: `Bearer ${key}` }
  });
  if (r.status === 404) return Response.json({ active: false });
  if (!r.ok) return Response.json({ error: 'stripe' }, { status: 502 });
  const s = await r.json();
  return Response.json({ active: s.status === 'complete' && ['active', 'trialing'].includes(s.subscription?.status) });
};
