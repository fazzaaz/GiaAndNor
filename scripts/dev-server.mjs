// Local preview of dist/ with the /api/request function. Not used in production.
// MOCK_EMAIL=1 fakes Resend and Turnstile so the form can be tried without accounts.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { onRequestPost } from '../functions/api/request.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const PORT = Number(process.env.PORT || 8788);
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain' };

if (process.env.MOCK_EMAIL) {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts) => {
    if (String(url).startsWith('https://api.resend.com/')) {
      console.log('[mock resend]', JSON.parse(opts.body));
      return new Response(JSON.stringify({ id: 'mock' }), { status: process.env.MOCK_EMAIL === 'fail' ? 500 : 200 });
    }
    if (String(url).startsWith('https://challenges.cloudflare.com/')) return new Response(JSON.stringify({ success: true }));
    return realFetch(url, opts);
  };
}
const env = process.env.MOCK_EMAIL
  ? { RESEND_API_KEY: 'mock', REQUEST_TO_EMAIL: 'owner@example.com', REQUEST_FROM_EMAIL: 'Gia&Nor <site@example.com>' }
  : process.env;

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname === '/api/request') {
    if (req.method !== 'POST') { res.writeHead(405); return res.end(); }
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const request = new Request(url, { method: 'POST', headers: req.headers, body: Buffer.concat(chunks) });
    const out = await onRequestPost({ request, env });
    res.writeHead(out.status, Object.fromEntries(out.headers));
    return res.end(await out.text());
  }
  if (url.pathname === '/') { res.writeHead(302, { Location: '/sv/' }); return res.end(); }
  let file = path.join(DIST, decodeURIComponent(url.pathname));
  if (!file.startsWith(DIST)) { res.writeHead(400); return res.end(); }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
    if (!url.pathname.endsWith('/')) { res.writeHead(308, { Location: url.pathname + '/' }); return res.end(); }
    file = path.join(file, 'index.html');
  }
  if (!fs.existsSync(file)) { res.writeHead(404, { 'Content-Type': TYPES['.html'] }); return res.end(fs.readFileSync(path.join(DIST, '404.html'))); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(PORT, () => console.log(`http://localhost:${PORT}/sv/`));
