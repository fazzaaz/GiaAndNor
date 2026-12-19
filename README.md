# Gia&Nor – webbplats

Statisk showroom-webbplats på engelska (`/en`, standard), svenska (`/sv`) och arabiska (`/ar`, höger till vänster).
Den byggs från mallarna i `src/` och språkfilerna i `src/locales/` och körs på Cloudflare Pages.
Formuläret skickas till en Cloudflare-funktion (`functions/api/request.js`) som mejlar förfrågan via Resend.

## Mappar

| Mapp / fil | Innehåll |
| --- | --- |
| `src/locales/*.json` | All text, en fil per språk |
| `src/sections/`, `src/snippets/`, `src/layout/` | Sidans delar (Liquid) |
| `src/home.json` | Startsidans ordning och vilka bilder som visas |
| `src/assets/` | CSS, JS, typsnitt och bilder (`img/`) |
| `src/static/` | `_redirects`, `_headers`, favicon (kopieras som de är) |
| `functions/api/request.js` | Tar emot formuläret, skräppostskydd, skickar mejl |
| `scripts/build.mjs` | Bygger `dist/` |

## Bygga och testa lokalt

```
npm install
npm run build                         # bygger dist/
MOCK_EMAIL=1 npm run dev              # http://localhost:8788/en/ (formuläret låtsas skicka)
npm test                              # testar formulärfunktionen
```

## Inställningar (Cloudflare Pages > Settings > Variables and Secrets)

| Variabel | Typ | Exempel | Används till |
| --- | --- | --- | --- |
| `SITE_URL` | Text | `https://giaandnor.se` | Canonical, hreflang, sitemap. Utan den byggs sidan med noindex. |
| `WHATSAPP_NUMBER` | Text | `46701234567` | WhatsApp-knapparna. Utan den går knapparna till formuläret. |
| `CONTACT_EMAIL` | Text | `hello@giaandnor.se` | Visas på sidan och i integritetspolicyn |
| `INSTAGRAM_URL` | Text | `https://instagram.com/gianor` | Valfri |
| `TURNSTILE_SITE_KEY` | Text | från Cloudflare Turnstile | Skräppostskydd (synligt i sidan, inte hemlig) |
| `TURNSTILE_SECRET` | **Secret** | från Cloudflare Turnstile | Måste finnas om site key finns |
| `RESEND_API_KEY` | **Secret** | från resend.com | Skicka mejl |
| `REQUEST_TO_EMAIL` | Text | `hello@giaandnor.se` | Vart förfrågningar skickas |
| `REQUEST_FROM_EMAIL` | Text | `Gia&Nor <forfragan@giaandnor.se>` | Avsändare, måste vara verifierad i Resend |

Efter att du ändrat en variabel: Deployments > senaste > Retry deployment (texterna byggs in vid bygget).
Inga nycklar ligger i koden.

Byggmall i Cloudflare Pages: Framework preset `None`, Build command `npm run build`, Build output directory `dist`.

## Betalning

Ingen betalning på sidan (v1). Betalningslänk skickas separat till varje kund efter godkänd skiss och ligger helt utanför den här koden.
