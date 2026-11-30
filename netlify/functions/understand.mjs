// Netlify Function: AI understanding for Naap Bolo (Gemini).
// The API key lives ONLY in the Netlify environment variable GEMINI_API_KEY — never in the repo or the browser.
// Without the key this returns 501 "key not set" and the app falls back to its built-in parser.

const MODELS = ['gemini-flash-lite-latest', 'gemini-3.1-flash-lite', 'gemini-flash-latest'];

const PROMPT = `You read what an Indian tailor said into a phone (Hindi, Hinglish, English or Devanagari, possibly with speech-recognition mistakes)
and fill an order form. Return ONLY JSON with these keys (use null when not said):
{
 "name": customer name in Roman script with honorific as spoken (e.g. "Sunita ji", "Imran bhai"),
 "garment": garment in Title Case English/Hinglish (e.g. "Blouse", "Sherwani", "Kurta pyjama", "Salwar suit"),
 "deliveryText": delivery time words as spoken (e.g. "parson", "Diwali se pehle"),
 "advance": advance amount in rupees as a number,
 "total": total price in rupees as a number,
 "phone": customer's 10-digit mobile number as a string of digits,
 "measurements": { "chest": n, "kamar": n, "baaju": n, "lambai": n, "gala": n },
 "command": "confirm" | "reject" | "repeat" | null
}
Field words: chest = chhaati/seena/chest/bust; kamar = kamar/waist; baaju = baaju/aasteen/sleeve/arm;
lambai = lambai/length/height/lamba/unchai; gala = gala/neck/collar.
Numbers are inches. Hindi number words: chaalis=40, chhattis=36, bayaalis=42, chaudah=14, solah=16, saath=60 etc.
Fractions: saadhe X = X+0.5, sava X = X+0.25, paune X = X-0.25, dedh = 1.5, dhai = 2.5.
If the tailor corrects himself ("chaalis nahi bayaalis") use the last number.
Write numbers EXACTLY as spoken. Never "fix" a number that looks too small or too big — the app asks the tailor about those.
If a bare number is said while the app asked for one specific field (given as "askedField"), put it in that field.
command: "confirm" for haan/sahi/yes/theek hai/ok; "reject" for nahi/galat/no; "repeat" for dobara/phir se. Otherwise null.`;

const json = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
});

export default async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'POST only' });
  // tolerate a key pasted with spaces, quotes or a trailing newline
  const key = String(process.env.GEMINI_API_KEY || '').trim().replace(/^["'`]+|["'`]+$/g, '').trim();
  if (!key) return json(501, { error: 'key not set' });

  let body;
  try { body = await req.json(); } catch { return json(400, { error: 'bad json' }); }
  const text = String(body.text || '').slice(0, 600);
  if (!text.trim()) return json(400, { error: 'empty' });
  const context = {
    step: String(body.step || 'measure'),
    askedField: body.askedField || null,
    knownCustomers: (Array.isArray(body.customers) ? body.customers : []).slice(0, 50).map(String),
  };

  const payload = {
    contents: [{ role: 'user', parts: [{ text: `${PROMPT}\n\nContext: ${JSON.stringify(context)}\nTailor said: """${text}"""` }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0 },
  };

  const tried = [];
  for (const model of MODELS) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 7000);
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', signal: ctrl.signal,
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify(payload),
      });
      clearTimeout(t);
      if (!r.ok) { let why = ''; try { why = (await r.json())?.error?.message?.slice(0, 120) || ''; } catch { /* ignore */ } tried.push(`${model}:${r.status} ${why}`); continue; } // busy / not available → try the next model
      const data = await r.json();
      const out = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
      const parsed = JSON.parse(out.replace(/^```json\s*|```$/g, ''));
      return json(200, { ...parsed, model });
    } catch (e) { tried.push(`${model}:${e.name}`); }
  }
  return json(502, { error: 'ai unavailable', tried });
};

export const config = { path: '/api/understand' };
