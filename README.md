# Gia&Nor – webbplats

Statisk showroom-webbplats på svenska (`/sv`, standard), engelska (`/en`) och arabiska (`/ar`, höger till vänster). `/` skickar besökaren till `/sv/`.
Den byggs från mallarna i `src/` och språkfilerna i `src/locales/` och körs på Cloudflare Pages.
Formuläret skickas till en Cloudflare-funktion (`functions/api/request.js`) som mejlar förfrågan via Resend.

## Mappar

| Mapp / fil | Innehåll |
| --- | --- |
| `src/locales/*.json` | All text, en fil per språk |
| `src/sections/`, `src/snippets/`, `src/layout/` | Sidans delar (Liquid) |
| `src/home.json` | Startsidans ordning och vilka bilder som visas |
| `src/assets/` | CSS, JS, typsnitt (`fonts/`, alla SIL OFL) och bilder (`img/`) |
| `photos/originals/` | Ägarens originalfoton (publiceras inte). `scripts/grade-photos.py` gör webbplatsens bilder av dem. |
| `src/static/` | `_redirects`, `_headers`, favicon (kopieras som de är) |
| `functions/api/request.js` | Tar emot formuläret, skräppostskydd, skickar mejl |
| `scripts/build.mjs` | Bygger `dist/` |

## Bygga och testa lokalt

```
npm install
npm run build                         # bygger dist/
MOCK_EMAIL=1 npm run dev              # http://localhost:8788/sv/ (formuläret låtsas skicka)
npm test                              # testar formulärfunktionen
```

## Inställningar (Cloudflare Pages > Settings > Variables and Secrets)

| Variabel | Typ | Exempel | Används till |
| --- | --- | --- | --- |
| `SITE_URL` | Text | `https://www.giaandnor.se` | Canonical, hreflang, sitemap. Produktionsbyggen (gren `main`) använder `https://www.giaandnor.se` om den saknas; övriga byggen utan den får noindex. |
| `WHATSAPP_NUMBER` | Text | `46701234567` | WhatsApp-knapparna. Utan den visas inga WhatsApp-knappar, bara formuläret. |
| `CONTACT_EMAIL` | Text | `hello@gianor.se` | Visas på sidan och i integritetspolicyn |
| `INSTAGRAM_URL` | Text | `https://instagram.com/gianor` | Valfri |
| `TURNSTILE_SITE_KEY` | Text | från Cloudflare Turnstile | Skräppostskydd (synligt i sidan, inte hemlig) |
| `TURNSTILE_SECRET` | **Secret** | från Cloudflare Turnstile | Måste finnas om site key finns |
| `RESEND_API_KEY` | **Secret** | från resend.com | Skicka mejl |
| `REQUEST_TO_EMAIL` | Text | `hello@gianor.se` | Vart förfrågningar skickas |
| `REQUEST_FROM_EMAIL` | Text | `Gia&Nor <forfragan@gianor.se>` | Avsändare, måste vara verifierad i Resend |

Efter att du ändrat en variabel: Deployments > senaste > Retry deployment (texterna byggs in vid bygget).
Inga nycklar ligger i koden.

Byggmall i Cloudflare Pages: Framework preset `None`, Build command `npm run build`, Build output directory `dist`.

## Betalning

Ingen betalning på sidan (v1). Betalningslänk skickas separat till varje kund efter godkänd skiss och ligger helt utanför den här koden.

## Bilder

Använd bara riktiga fotografier. AI-genererade bilder får inte visas som produktfoton eller som foton av verkliga personer.
Sektionen `founders` (ett litet foto av Gia och Nor bredvid en kort text) finns i `src/sections/founders.liquid` men är inte med i `src/home.json`.
Lägg till den först när det finns ett verifierat originalfoto och en text från ägaren (`founders.*` i språkfilerna).
