// Tests for functions/api/request.js with Resend and Turnstile mocked.
import assert from 'node:assert/strict';
import { onRequestPost } from '../functions/api/request.js';

let sent = [];
let turnstileOk = true;
let resendStatus = 200;
globalThis.fetch = async (url, opts) => {
  if (String(url).includes('turnstile')) return new Response(JSON.stringify({ success: turnstileOk }));
  if (String(url).includes('resend')) { sent.push(JSON.parse(opts.body)); return new Response('{}', { status: resendStatus }); }
  throw new Error('unexpected fetch ' + url);
};
const ENV = { RESEND_API_KEY: 'k', REQUEST_TO_EMAIL: 'owner@example.com', REQUEST_FROM_EMAIL: 'Site <s@example.com>' };
const good = { word: 'Nora', email: 'a@b.se', phone: '', via: 'Email', lang: 'sv', website: '' };
const post = (body, env = ENV, headers = {}) => onRequestPost({
  env,
  request: new Request('https://giaandnor.se/api/request', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://giaandnor.se', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) }),
});

const tests = {
  'valid request is emailed': async () => {
    const r = await post(good); assert.equal(r.status, 200); assert.equal(sent.length, 1);
    assert.equal(sent[0].reply_to, 'a@b.se'); assert.match(sent[0].text, /Name or word: Nora/); assert.match(sent[0].subject, /Nora/);
  },
  'not configured gives 503': async () => { assert.equal((await post(good, {})).status, 503); assert.equal(sent.length, 0); },
  'missing word gives 422': async () => { assert.equal((await post({ ...good, word: ' ' })).status, 422); },
  'bad email gives 422': async () => { assert.equal((await post({ ...good, email: 'nope' })).status, 422); },
  'bad via gives 422': async () => { assert.equal((await post({ ...good, via: 'Fax' })).status, 422); },
  'WhatsApp without phone gives 422': async () => { assert.equal((await post({ ...good, via: 'WhatsApp' })).status, 422); },
  'WhatsApp with phone is ok': async () => { assert.equal((await post({ ...good, via: 'WhatsApp', phone: '+46 70 000 00 00' })).status, 200); },
  'honeypot pretends success, sends nothing': async () => { const r = await post({ ...good, website: 'x' }); assert.equal(r.status, 200); assert.equal(sent.length, 0); },
  'foreign origin gives 403': async () => { assert.equal((await post(good, ENV, { Origin: 'https://evil.example' })).status, 403); },
  'bad json gives 400': async () => { assert.equal((await post('{nope')).status, 400); },
  'turnstile failure gives 403': async () => { turnstileOk = false; assert.equal((await post({ ...good, 'cf-turnstile-response': 't' }, { ...ENV, TURNSTILE_SECRET: 's' })).status, 403); assert.equal(sent.length, 0); },
  'turnstile missing token gives 403': async () => { assert.equal((await post(good, { ...ENV, TURNSTILE_SECRET: 's' })).status, 403); },
  'turnstile success sends': async () => { assert.equal((await post({ ...good, 'cf-turnstile-response': 't' }, { ...ENV, TURNSTILE_SECRET: 's' })).status, 200); },
  'Resend failure gives 502': async () => { resendStatus = 500; assert.equal((await post(good)).status, 502); },
  'newlines cannot reach the subject': async () => { const r = await post({ ...good, word: 'A\r\nBcc: x@y.z' }); assert.equal(r.status, 200); assert.ok(!/[\r\n]/.test(sent[0].subject)); },
  'unknown language falls back to en': async () => { await post({ ...good, lang: 'xx' }); assert.match(sent[0].text, /Page language: en/); },
};
let fail = 0;
for (const [name, fn] of Object.entries(tests)) {
  sent = []; turnstileOk = true; resendStatus = 200;
  const origErr = console.error; console.error = () => {};
  try { await fn(); console.log('PASS', name); } catch (e) { fail++; console.log('FAIL', name, e.message); } finally { console.error = origErr; }
}
console.log(`${Object.keys(tests).length - fail}/${Object.keys(tests).length} passed`);
process.exit(fail ? 1 : 0);
