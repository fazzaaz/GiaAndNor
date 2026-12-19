// Cloudflare Pages Function: POST /api/request
// Receives the short request form, checks it, verifies Cloudflare Turnstile and emails it to Gia&Nor via Resend.
//
// Environment variables (Cloudflare Pages > Settings > Variables and Secrets; mark the keys as secrets):
//   RESEND_API_KEY      secret, from resend.com
//   REQUEST_TO_EMAIL    where requests are delivered, e.g. hello@giaandnor.se
//   REQUEST_FROM_EMAIL  verified sender in Resend, e.g. "Gia&Nor <forfragan@giaandnor.se>"
//   TURNSTILE_SECRET    secret, from Cloudflare Turnstile (required whenever TURNSTILE_SITE_KEY is set at build)

const LANGS = ['en', 'sv', 'ar'];
const VIA = ['Email', 'WhatsApp', 'Phone'];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_BODY = 10_000;

const json = (status, data) => new Response(JSON.stringify(data), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
});
const clean = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim() : '').slice(0, max);
const oneLine = s => s.replace(/[\r\n]+/g, ' ');

async function readBody(request) {
  const type = request.headers.get('Content-Type') || '';
  const text = await request.text();
  if (text.length > MAX_BODY) return null;
  if (type.includes('application/json')) {
    try { return JSON.parse(text); } catch { return null; }
  }
  if (type.includes('application/x-www-form-urlencoded')) return Object.fromEntries(new URLSearchParams(text));
  return null;
}

async function verifyTurnstile(secret, token, ip) {
  if (!token) return false;
  const body = new FormData();
  body.append('secret', secret);
  body.append('response', token);
  if (ip) body.append('remoteip', ip);
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
  if (!res.ok) return false;
  const out = await res.json();
  return out.success === true;
}

export async function onRequestPost({ request, env }) {
  // Only accept posts from this site.
  const origin = request.headers.get('Origin');
  if (origin && new URL(origin).host !== new URL(request.url).host) return json(403, { ok: false, error: 'origin' });

  if (!env.RESEND_API_KEY || !env.REQUEST_TO_EMAIL || !env.REQUEST_FROM_EMAIL) {
    return json(503, { ok: false, error: 'not_configured' });
  }

  const data = await readBody(request);
  if (!data || typeof data !== 'object') return json(400, { ok: false, error: 'bad_request' });

  // Honeypot: bots fill the hidden field. Pretend success so they learn nothing.
  if (clean(data.website, 200)) return json(200, { ok: true });

  const word = clean(data.word, 80);
  const email = clean(data.email, 200);
  const phone = clean(data.phone, 40);
  const via = clean(data.via, 20);
  const lang = LANGS.includes(data.lang) ? data.lang : 'en';

  const errors = [];
  if (!word) errors.push('word');
  if (!EMAIL.test(email)) errors.push('email');
  if (!VIA.includes(via)) errors.push('via');
  if ((via === 'WhatsApp' || via === 'Phone') && !phone) errors.push('phone');
  if (errors.length) return json(422, { ok: false, error: 'invalid', fields: errors });

  if (env.TURNSTILE_SECRET) {
    const ok = await verifyTurnstile(env.TURNSTILE_SECRET, clean(data['cf-turnstile-response'], 2048), request.headers.get('CF-Connecting-IP'));
    if (!ok) return json(403, { ok: false, error: 'captcha' });
  }

  const text = [
    'New request from the Gia&Nor website',
    '',
    `Name or word: ${word}`,
    `Email: ${email}`,
    `Phone: ${phone || '-'}`,
    `Contact via: ${via}`,
    `Page language: ${lang}`,
    `Received: ${new Date().toISOString()}`,
  ].join('\n');

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: env.REQUEST_FROM_EMAIL,
      to: env.REQUEST_TO_EMAIL.split(',').map(s => s.trim()).filter(Boolean),
      reply_to: email,
      subject: oneLine(`Request: ${word} (${via}, ${lang})`),
      text,
    }),
  });
  if (!res.ok) {
    console.error('Resend error', res.status, await res.text().catch(() => ''));
    return json(502, { ok: false, error: 'send_failed' });
  }
  return json(200, { ok: true });
}

// Every other method (POST is handled above).
export function onRequest() {
  return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } });
}
