# Naap Bolo — voice notebook for tailors

A neighbourhood tailor **says** a customer's measurements in Hindi / Hinglish ("chhaati chaalis, kamar chhattis…").
Naap Bolo writes them down, **reads them back**, asks when a number sounds odd ("Chaalis ya chaudah?"),
and saves them to the customer's page. When the order is ready, one tap sends a WhatsApp message with the balance due.

Built for Scaler × Wispr Flow **"India Runs on Voice"**, Round 2 (Small business theme).

## Run it

```bash
docker compose up --build
```

Open **http://localhost:3000**. No `.env`, no API keys needed.

Without Docker (Node 18+):

```bash
node tools/serve.mjs      # → http://localhost:3000
```

Tips
- Mic works on `localhost` and HTTPS in Chrome / Edge (desktop and Android). Firefox has no speech recognition, so it falls back to typing.
- **Demo mode** (no mic needed): open `http://localhost:3000/?demo=1`, or turn on *Demo mode* in Settings. It plays four scripted orders through the same parser and screens.
- First open shows the empty "pehla din" screen. Settings → **Reset demo data** loads Sunita ji, Rekha ji and Imran bhai.

## Tests

```bash
node tests/parser.test.mjs
```

70+ cases: Hindi number words 0–100 (with spelling variants), Devanagari input, English numbers, `saadhe / sava / paune / dedh / dhai`,
mid-sentence corrections ("chalis nahi bayaalis"), confusable pairs (chaudah/chaalis, solah/saath…), range checks, amounts
("do hazaar paanch sau"), delivery dates ("parson", "shukravaar"), fuzzy customer names, and the WhatsApp link.

## How it works

| File | What it does |
|---|---|
| `app/js/parser.js` | Hinglish/Devanagari → numbers → fields. Devanagari is transliterated with schwa deletion, spellings are squashed (`chaalis/chalis/chaliis` → one key), then keywords set the field, `nahi/sorry/matlab` correct the last one, and bare numbers fill chest → kamar → baaju → lambai in order. |
| `app/js/validate.js` | Ranges (chest 28–60″, kamar 24–60″, baaju 5–30″, lambai 8–60″, gala 10–22″), confusable pairs, kamar > chest + 10 check. Scales for cm. |
| `app/js/speech.js` | Web Speech API wrapper: `hi-IN` first, retries `en-IN`, 6 s watchdog (Android Chrome sometimes fires no events), picks the best of 3 alternatives. Read-back uses `speechSynthesis` with a Hindi voice → English voice → on-screen text. |
| `app/js/demo.js` | Scripted phrases fed through the same callbacks as the mic. |
| `app/js/store.js` | `localStorage` data layer (customers, orders, settings). Falls back to memory if storage is blocked. |
| `app/js/whatsapp.js` | `wa.me` link with shop name, customer, garment, ready date and balance. |
| `app/js/app.js` | Router + the 13 screens from `design-reference/`. |

Rules the app follows: voice first, typing only as a fallback; **never saves without a read-back and a tap on "Haan, sahi"**;
asks about odd numbers instead of silently accepting them; never dead-ends if the mic fails (type box + number pad appear on the same screen).

No backend, no accounts, no keys. Works offline after first load (service worker).

## License

MIT — see [LICENSE](LICENSE).
