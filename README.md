# Naap Bolo — voice notebook for tailors

**A neighbourhood tailor says the measurements in Hindi/Hinglish; Naap Bolo writes them down, reads them back, and saves them to the customer's page.**

<img src="docs/home.jpg" alt="Naap Bolo home screen" width="300">

Built for **Scaler × Wispr Flow "India Runs on Voice" — Round 2 (prototype)**, theme: Small business.

## Links

- Live link: [live link]
- Demo video: [YouTube link]

## Run it

```bash
docker compose up
```

Open **http://localhost:3000** — the showcase website, with the app running live in a phone frame. The app alone is at **http://localhost:3000/app/**. No keys, no `.env`, no other steps. (Add `--build` after changing files.)

Without Docker (Node 18+): `node tools/serve.mjs`, then open http://localhost:3000 (site) or http://localhost:3000/app/ (app).

## Try the voice

- Use **Chrome or Edge** and allow the microphone. For the best mic reliability open the app full screen (`/app/`); inside the website's phone frame some browsers block the mic, and the page then shows an "Open full screen app" banner.
-  Speech recognition needs **HTTPS or localhost**, so `http://localhost:3000` works on a computer. On a phone, use the live link (HTTPS).
- Tap the mic and say: *"Naya order, Sunita ji, blouse"* → then *"chhaati chaalis, kamar chhattis, baaju das, lambai atthaais"*.
- The app reads the numbers back and asks about odd ones (*"Chaalis ya chaudah?"*). It only saves after you tap **"Haan, sahi"** and **"Haan, save karo"**.

**Demo mode (no mic needed):** flip the *Demo mode* switch under the phone on the website, open `http://localhost:3000/app/?demo=1`, or turn on *Demo mode* in Settings. Four scripted orders (Hinglish, English numbers, a confusable "chaudah", and Devanagari) go through the same parser and screens. Settings → **Reset demo data** loads sample customers (Sunita ji, Rekha ji, Imran bhai).

## Tests

```bash
node tests/parser.test.mjs
```

71 cases: Hindi number words 0–100 with spelling variants, Devanagari digits and words, English numbers, `saadhe/sava/paune/dedh/dhai`, corrections (*"chhaati chaalis nahi bayaalis"*), confusable pairs (chaudah/chaalis, solah/saath…), range checks, amounts, delivery dates, fuzzy names, the WhatsApp link.

Every push runs the tests and `scripts/verify.sh` on GitHub Actions (`.github/workflows/check.yml`).

`sh scripts/verify.sh` copies the repo to a temp folder, runs `docker compose up -d --build`, waits for the health check and checks that port 3000 serves Naap Bolo (not the nginx default page).

## What it depends on

| Dependency | Used for | If missing |
|---|---|---|
| Browser speech recognition (Web Speech API, `hi-IN` → `en-IN`) | Hearing the tailor | Type box + big number pad appear on the same screen. A 6 s watchdog catches the Android case where no events fire. Firefox has no recognition, so it always uses typing. |
| `speechSynthesis` (Hindi voice → English voice) | Reading measurements back | Read-back is shown as text with a "sound nahi mili" note; the confirm tap is still required. |
| **Optional:** AI understanding (Google Gemini, via `netlify/functions/understand.mjs`) | Messy sentences, any garment name, “height” → lambai, phone numbers — used only when the built-in parser understands nothing | **Not needed.** With no key the endpoint answers `501 key not set` (or doesn't exist, as in Docker) and the app silently uses its built-in parser. The key lives only in the host's environment variable `GEMINI_API_KEY`, never in the repo or the browser. If the API gets costly or stops, nothing breaks. |
| WhatsApp `wa.me` link | "Ready hai" message with balance | Opens WhatsApp Web / app; with no phone number saved, WhatsApp asks whom to send to. |

No accounts, no database, and no keys needed to run (the optional AI function above is the only server-side piece, and it is off without a key). Data stays in the phone's `localStorage` (Settings → Export data downloads it as JSON). Fonts are self-hosted and a service worker caches the app, so it works offline after the first load.

## Project structure

```
index.html           showcase website (served at /)
site/                website CSS + JS (pastel look, phone frame, demo toggle)
app/                 the app (served at /app/)
  index.html
  css/app.css
  fonts/             Baloo 2, Mukta, Caveat (woff2, self-hosted)
  js/app.js          router + 13 screens
  js/parser.js       Hindi/Hinglish/Devanagari → measurements
  js/validate.js     ranges, confusable pairs, kamar vs chest
  js/speech.js       recognition + read-back with fallbacks
  js/demo.js         scripted demo mode
  js/store.js        localStorage data layer
  js/whatsapp.js     wa.me link builder
  sw.js              offline cache
tests/parser.test.mjs
design-reference/    the 13 screen designs (visual spec)
docker/nginx.conf    nginx on port 3000
Dockerfile, docker-compose.yml
scripts/verify.sh    clean-copy Docker check
tools/serve.mjs      tiny dev server without Docker
```

## Voice flow

1. Tap the mic: *"Naya order, Imran bhai, sherwani, number 98765 43210"* → app asks **"Naam Imran bhai, kapda Sherwani — sahi hai?"** → say *haan*.
2. Say any measurements. Anything missing is asked one by one (*"Chest 40. Ab kamar boliye."*) until chest, kamar, baaju, lambai and gala are said or skipped ("Chhodo").
3. Odd numbers get a question (*"Chaalis ya chaudah?"*). Then a full read-back and **"Haan, sahi"** → order slip → save.
4. Any order can be edited (✏️ Badlo) or deleted (🗑 Hatao) from its page; Orders has search.

## Limits of this prototype

- Hindi + English only; Marathi, Tamil and Gujarati are shown as "coming soon".
- Recognition quality depends on the browser's speech service (Chrome sends audio to its own servers; it needs internet even though the app itself works offline).
- Data lives on one device; there is no sync or backup beyond Export data.
- WhatsApp opens a pre-filled chat; the tailor still taps Send.
- Measurement set is fixed (chest, kamar, baaju, lambai, gala).

## License

MIT — see [LICENSE](LICENSE).
