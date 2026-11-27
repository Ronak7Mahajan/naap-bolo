# ROUND 2 RULES (from the dashboard, "Build requirements")

Round 2 · 27–30 Nov. Build a working prototype, not a full product. Full version is built at the finale / Round 3 (continues the SAME idea). Submit only once, by **30 Nov, 11:59 pm**. Voice-first: end users give input by voice. Any tech stack is allowed as long as it runs with Docker Compose. No specific Docker Compose template; follow Docker's official getting-started guide.

## 1. Code on GitHub (must start or the build cannot move ahead)
- Public repo.
- `docker-compose.yml` at the root. App starts with one command: `docker compose up`.
- Expose the app on a port in compose (e.g. `ports: - "3000:3000"`). That port must show the real app, NOT a default server page.
- Must start and show its main screen WITHOUT any secret keys (no OpenAI/Google key). A feature needing a key may show "key not set".
- If env vars are used: add `.env.example` with placeholder values; app must start without a `.env` file. Do not commit real keys.
- Write your own code during the hackathon, about 300 lines or more. A starter template with only small changes will not pass.
- Tip: ask a friend to download the repo and run it before submitting.

## 2. Demo video on YouTube
Public or unlisted, 3 minutes or less. Show the product working.

## 3. Pitch deck (PDF)
They read the WORDS, not the pictures, so write key points as text. PDF, max 30 pages, max 10 MB. Must cover:
1. Problem and solution: who has the problem and how the product solves it
2. Who it is for: who the users are and how many of them there could be
3. What it depends on: the voice tools, AI models or other services used, and what happens if they get costly or stop working
4. Launch plan: how you will reach your first users and grow

## 4. Live link (optional)
A link where anyone can try the product. Small bonus if it works; not having one never counts against you. You host it yourself.

## FAQ answers
- Minimum prototype: voice-first, working; does not need to be a full product.
- Accuracy/language/accent expectations: not specified.

## Still to paste from dashboard
### "See what to build" (problem statement), exact text
[PASTE HERE]

### "How builds are evaluated" (judging criteria), exact text
[PASTE HERE]

### Unread FAQ items: "If the app fails docker compose up, can I fix and resubmit?" / "How long must the public repo stay public?" / "Who should submit for Round 2?"
[PASTE ANSWERS HERE]
