# CLAUDE.md — Naap Bolo (Round 2 prototype)

## What this is
Voice notebook for neighbourhood tailors in India. Tailor speaks measurements in Hindi/Hinglish → app writes them down → reads them back → saves to the customer's page → can send a WhatsApp reminder when the order is ready.
Hackathon: Scaler × Wispr Flow "India Runs on Voice". Theme: Small business. Round 2 = working prototype + live link + GitHub + YouTube + pitch deck.

## Format
Built in two steps:
1. NOW: the app only, in `/app/` (phone-size 390×844, full-screen on phones).
2. LATER: a pastel showcase website at `/` whose hero shows the app live in a phone-frame iframe (`allow="microphone"`). That website is the public live link.
Plain HTML/CSS/vanilla JS, no build step. localStorage only. Static host + Dockerfile.
App look = denim/cream (design system below). Site look (later) = pastel.

## Hackathon hard rules (build is rejected if broken)
- `docker compose up` must start the app at http://localhost:3000 and show the real main screen (not a default server page), with NO .env and NO secret keys.
- `docker-compose.yml` at repo root, port 3000:3000. `.env.example` with placeholders. Never commit real keys.
- Write original code (≥ 300 lines of own code); no starter template.
- Repo public. Submission is once only, deadline 30 Nov 11:59 pm.

## Rules
1. Voice first. Typing is only a fallback.
2. ALWAYS read back before saving. No silent saves.
3. Question odd numbers (out of range, or confusable: chaudah/chalis, solah/saath).
4. Hinglish UI text, short, warm ("Haan, sahi", "Dobara bolo").
5. Big touch targets (≥ 48px). One-hand use.
6. Works offline; never dead-ends if the mic fails.
7. No API keys in client code.

## Screens (13) and buttons
| Screen | Button → goes to |
|---|---|
| Home | mic → NewOrder; customer row → History; Orders tab → Orders; Settings |
| EmptyHome | mic → NewOrder |
| NewOrder | mic → Measure |
| Measure (listening) | stop / "Haan, sahi" → Summary; "Dobara bolo" → Relisten |
| Relisten | speaks again → Measure |
| Summary (order slip) | "Haan, save karo" → Saved; "Kuch badalna hai" → Relisten |
| Saved | → Home / Orders |
| Orders | row → History |
| History | "Bolkar sunao" → Speaking; "Wahi naap lo" → Measure; "Ready hai" → Ready |
| Speaking | back → History |
| Ready | "WhatsApp pe bhejo" → Sent |
| Sent | → Home / Orders |
| Settings | toggles stay on page |

## Voice commands
naap (measure), dobara bolo (repeat), haan sahi (confirm), nahi (reject/correct), ready hai, bolkar sunao (read aloud).

## Data model
Customer{id,name,phone} · Order{id,customerId,garment,measurements{chest,kamar,baaju,lambai,gala},deliveryDate,advance,total,status silai|ready} · Settings{shopName,language,unit inch|cm,readBack,askOnOdd,autoWhatsApp}. balance = total − advance.
Ranges (inch): chest 28–60, kamar 24–60, baaju 5–30, lambai 8–60, gala 10–22. kamar > chest+10 → confirm.

## Design system
Cream grid paper #F7F3EA (grid #E8DFCB) · denim #22306B + white dashed stitch outlines · tape yellow #F2B705 · thread red #C2402A · muted #5A5F72 · WhatsApp #E3F4E8 / #3E8E5E. Fonts: Baloo 2 (headings, numbers), Mukta (body), Caveat (chalk notes only).

## Sample data
Sunita ji, Rekha ji, Imran bhai.

## Known risks
- Web Speech API on Android Chrome: partial support, needs HTTPS, can fire no events → keep 6s watchdog + typing fallback + demo mode.
- Firefox has no speech recognition → show fallback.

## Working style (owner preference)
Keep replies as points: what was done, what you think should change, errors. No long explanations.
