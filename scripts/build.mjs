// Builds the static Gia&Nor site into dist/ from the Liquid templates and the language files.
//
// Settings come from environment variables (set them in Cloudflare Pages > Settings > Variables):
//   SITE_URL            e.g. https://www.giaandnor.se. Production builds (CF_PAGES_BRANCH=main) fall back to
//                       https://www.giaandnor.se; any other build without it is noindex (previews, local).
//   WHATSAPP_NUMBER     e.g. 46701234567          (without it the WhatsApp buttons go to the form)
//   CONTACT_EMAIL       shown on the site
//   INSTAGRAM_URL       optional
//   TURNSTILE_SITE_KEY  public Cloudflare Turnstile site key (optional but recommended)
import { Liquid } from 'liquidjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const OUT = path.join(ROOT, process.env.OUT_DIR || 'dist');

const env = k => (process.env[k] || '').trim();
const PRODUCTION_URL = 'https://www.giaandnor.se';
const siteUrl = (env('SITE_URL') || (env('CF_PAGES_BRANCH') === 'main' ? PRODUCTION_URL : '')).replace(/\/+$/, '');
const site = {
  url: siteUrl || 'https://example.invalid',
  noindex: !siteUrl,
  turnstile_site_key: env('TURNSTILE_SITE_KEY'),
};
const settings = {
  whatsapp_number: env('WHATSAPP_NUMBER'),
  contact_email: env('CONTACT_EMAIL'),
  instagram_url: env('INSTAGRAM_URL'),
  logo: null,
  favicon: null,
};

// Swedish is the default language: / goes to /sv/ and x-default points to Swedish.
const LANGS = ['sv', 'en', 'ar'];
const DEFAULT_LANG = 'sv';
const localeFile = l => path.join(SRC, 'locales', `${l}.json`);
const locales = Object.fromEntries(LANGS.map(l => [l, JSON.parse(fs.readFileSync(localeFile(l), 'utf8'))]));
const images = JSON.parse(fs.readFileSync(path.join(SRC, 'images.json'), 'utf8'));
const home = JSON.parse(fs.readFileSync(path.join(SRC, 'home.json'), 'utf8'));

const lookup = (obj, key) => key.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
const esc = v => String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const imageObj = name => {
  const m = images[name];
  if (!m) throw new Error(`Unknown image: ${name}`);
  return { name, ...m };
};

function translate(lang, key, args) {
  let s = lookup(locales[lang], key) ?? lookup(locales[DEFAULT_LANG], key);
  if (s == null) throw new Error(`Missing translation: ${key}`);
  for (const a of args) if (Array.isArray(a)) s = s.replace(new RegExp(`\\{\\{\\s*${a[0]}\\s*\\}\\}`, 'g'), a[1]);
  return s;
}

function makeEngine(lang, globals) {
  const engine = new Liquid({ globals, root: [path.join(SRC, 'snippets')], extname: '.liquid', jsTruthy: false, strictFilters: true });
  engine.registerFilter('t', (key, ...args) => translate(lang, key, args));
  engine.registerFilter('asset_url', n => `/assets/${n}`);
  engine.registerFilter('stylesheet_tag', u => `<link rel="stylesheet" href="${u}">`);
  engine.registerFilter('preload_tag', u => `<link rel="preload" href="${u}" as="font" type="font/woff2" crossorigin>`);
  engine.registerFilter('image_url', i => i);
  engine.registerFilter('json', v => JSON.stringify(v));
  engine.registerFilter('image_tag', (img, ...args) => {
    const o = Object.fromEntries(args.filter(Array.isArray));
    const src = w => `/assets/img/${img.name}-${w}.${img.format || 'jpg'}`;
    const largest = img.widths[img.widths.length - 1];
    const srcset = img.widths.map(w => `${src(w)} ${w}w`).join(', ');
    return `<img src="${src(largest)}" srcset="${srcset}" sizes="${esc(o.sizes || '100vw')}" width="${img.width}" height="${img.height}" alt="${esc(o.alt)}" class="${esc(o.class)}" loading="${esc(o.loading || 'lazy')}" decoding="async"${o.fetchpriority && o.fetchpriority !== 'auto' ? ` fetchpriority="${o.fetchpriority}"` : ''}>`;
  });
  const sectionFile = n => fs.readFileSync(path.join(SRC, 'sections', `${n}.liquid`), 'utf8');
  const renderSection = (type, scope, sectionSettings = {}) =>
    engine.parseAndRender(sectionFile(type), { ...scope, section: { settings: sectionSettings } });
  engine.registerTag('section', {
    parse(tok) { this.name = tok.args.replace(/['"]/g, '').trim(); },
    *render(ctx) { return yield renderSection(this.name, ctx.getAll()); },
  });
  return { engine, renderSection };
}

const pageUrl = (lang, rel) => `${site.url}/${lang}/${rel}`;
const languages = LANGS.map(l => ({ iso_code: l, root_url: `/${l}` }));

async function renderPage({ lang, rel, template, page = null, pageTitle = '', pageDescription = '', body }) {
  const alternates = template === '404' ? [] : [
    ...LANGS.map(l => ({ hreflang: l, url: pageUrl(l, rel) })),
    { hreflang: 'x-default', url: pageUrl(DEFAULT_LANG, rel) },
  ];
  const scope = {
    site, settings, alternates, page,
    page_title: pageTitle,
    page_description: pageDescription,
    request: { locale: { iso_code: lang, root_url: `/${lang}` }, path: `/${lang}/${rel}` },
    routes: { root_url: `/${lang}/` },
    localization: { available_languages: languages },
    shop: { name: 'Gia&Nor' },
    template: { name: template },
    canonical_url: template === '404' ? '' : pageUrl(lang, rel),
  };
  const { engine, renderSection } = makeEngine(lang, scope);
  const content = await body(renderSection, scope);
  return engine.parseAndRender(fs.readFileSync(path.join(SRC, 'layout', 'theme.liquid'), 'utf8'), { ...scope, content_for_layout: content });
}

function write(rel, html) {
  const file = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
}

fs.rmSync(OUT, { recursive: true, force: true });
// Date the privacy policy text last changed. Update it by hand when the policy changes (not on every build).
const PRIVACY_UPDATED = '2026-12-20';
const today = new Date().toISOString().slice(0, 10);
const contactFor = lang => settings.contact_email
  ? `<a href="mailto:${esc(settings.contact_email)}" dir="ltr"><bdi>${esc(settings.contact_email)}</bdi></a>`
  : translate(lang, 'privacy_page.contact_fallback', []);

for (const lang of LANGS) {
  // Homepage
  write(`${lang}/index.html`, await renderPage({
    lang, rel: '', template: 'index',
    body: async (renderSection, scope) => {
      let out = '';
      for (const s of home.sections) {
        const imgs = Object.fromEntries(Object.entries(s.images || {}).map(([k, v]) => [k, imageObj(v)]));
        out += await renderSection(s.type, scope, imgs);
      }
      return out;
    },
  }));
  // Privacy policy
  const t = k => translate(lang, `privacy_page.${k}`, []);
  write(`${lang}/privacy/index.html`, await renderPage({
    lang, rel: 'privacy/', template: 'page',
    pageTitle: t('title'), pageDescription: t('description'),
    page: {
      title: t('title'),
      content: translate(lang, 'privacy_page.body_html', [['contact', contactFor(lang)]]) +
        `<p class="muted">${translate(lang, 'privacy_page.updated', [['date', PRIVACY_UPDATED]])}</p>`,
    },
    body: (renderSection, scope) => renderSection('main-page', scope),
  }));
}

// 404 (Cloudflare Pages serves /404.html for unknown paths). Swedish first, with a way back in every language.
const notFoundLinks = LANGS.map(l => `<a href="/${l}/" lang="${l}" hreflang="${l}"${l === 'ar' ? ' dir="rtl"' : ''}>${esc(translate(l, 'notice.back', []))}</a>`).join('');
write('404.html', await renderPage({
  lang: DEFAULT_LANG, rel: '', template: '404',
  pageTitle: translate(DEFAULT_LANG, 'notice.not_found', []),
  page: {
    title: translate(DEFAULT_LANG, 'notice.not_found', []),
    content: `<p>${esc(translate(DEFAULT_LANG, 'notice.body', []))}</p><p class="not-found__links">${notFoundLinks}</p>`,
  },
  body: (renderSection, scope) => renderSection('main-page', scope),
}));

// Assets
fs.cpSync(path.join(SRC, 'assets'), path.join(OUT, 'assets'), { recursive: true });
fs.cpSync(path.join(SRC, 'static'), OUT, { recursive: true });
// The root redirect follows DEFAULT_LANG so _redirects and the build cannot disagree.
const redirectsFile = path.join(OUT, '_redirects');
fs.writeFileSync(redirectsFile, fs.readFileSync(redirectsFile, 'utf8').replaceAll('{{DEFAULT_LANG}}', DEFAULT_LANG));

// Root goes to the default language.
write('index.html', `<!doctype html><html lang="${DEFAULT_LANG}"><meta charset="utf-8"><title>Gia&amp;Nor</title><meta name="robots" content="noindex"><link rel="canonical" href="${pageUrl(DEFAULT_LANG, '')}"><meta http-equiv="refresh" content="0; url=/${DEFAULT_LANG}/"><a href="/${DEFAULT_LANG}/">Gia&amp;Nor</a></html>`);

// robots.txt and sitemap.xml
write('robots.txt', site.noindex
  ? 'User-agent: *\nDisallow: /\n'
  : `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`);
const urls = ['', 'privacy/'].flatMap(rel => LANGS.map(lang => {
  const alts = [...LANGS.map(l => `    <xhtml:link rel="alternate" hreflang="${l}" href="${pageUrl(l, rel)}"/>`),
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${pageUrl(DEFAULT_LANG, rel)}"/>`].join('\n');
  return `  <url>\n    <loc>${pageUrl(lang, rel)}</loc>\n    <lastmod>${today}</lastmod>\n${alts}\n  </url>`;
}));
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`);

console.log(`Built ${OUT} for ${site.url}${site.noindex ? ' (noindex: SITE_URL not set)' : ''}` +
  `${settings.whatsapp_number ? '' : ' | WHATSAPP_NUMBER not set'}${settings.contact_email ? '' : ' | CONTACT_EMAIL not set'}`);
