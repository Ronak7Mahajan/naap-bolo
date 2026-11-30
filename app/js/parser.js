// Hindi / Hinglish / English measurement parser for Naap Bolo.
// Input: whatever the speech engine heard (Devanagari, Roman Hinglish, digits, mixed).
// Output: { chest, kamar, baaju, lambai, gala, confidence, flags[] }

import { FIELDS, POSITIONAL, checkAll } from './validate.js';

/* ---------- Hindi number words 0–100 (first spelling = display form) ---------- */
const HINDI = [
  'shunya|shoonya|sunya|sifar|zero', 'ek|ik|aek', 'do|dou', 'teen|tin|tiin', 'chaar|char',
  'paanch|panch|panj|paach', 'chhah|chhe|chhai|chah|che|chhey', 'saat|sat', 'aath|ath|aat', 'nau|nao|nav',
  'das|dus|dass', 'gyarah|gyaarah|gyara|igyarah|gyarha', 'barah|baarah|bara|barha', 'terah|tera|tehra|terha',
  'chaudah|chauda|chodah|choda|chaudha|chowdah', 'pandrah|pandra|pandarah|pondrah|pandhra',
  'solah|sola|solha|sorah', 'satrah|satra|sattrah|satarah', 'atharah|athara|attharah|athrah|atthara',
  'unnis|unees|unnees|unis|unnish', 'bees|bis', 'ikkis|ikkees|ekkis|ikis', 'baais|bais|baees|bayees|bayis',
  'teis|teyis|teiis|teyees', 'chaubis|chaubees|chobis', 'pachchis|pachis|pacchis|pachees|pachhis',
  'chhabbis|chabbis|chhabis|chhabbees', 'sattais|sataais|sattaees|satais|sattayis',
  'atthais|athais|athaais|atthaees|atthayis|attais|atthaees', 'untis|unatis|untees|untiis', 'tees|tis|tiis',
  'ikattis|iktis|ikatees|ikattees|ikkatis', 'battis|batees|battees|batis', 'taintis|tentis|taintees|tetis|taitis',
  'chautis|chontis|chautees|chauntis|chotis', 'paintis|pentis|paintees|paitis',
  'chhattis|chattis|chhatees|chhattees|chhatis', 'saintis|sentis|saintees|saitis',
  'adtis|artis|adatis|aratis|adtees|artees|addtis', 'untalis|unchalis|untaalis|untalees',
  'chaalis|chalis|chaliis|chalees|chaalees|chaalish|chalish', 'iktalis|iktaalis|iktalees|ikchalis',
  'bayaalis|bayalis|byalis|beyalis|bayalees|byaalis|baialis', 'taintalis|tentalis|taintaalis|tetalis',
  'chavaalis|chavalis|chawalis|chauvalis|chawaalis|chaualis', 'paintalis|pentalis|paintaalis|petalis',
  'chhiyalis|chiyalis|chhiyaalis|chhayalis', 'saintalis|sentalis|saintaalis|setalis',
  'adtalis|artalis|adtaalis|artaalis|adtalees', 'unchaas|unchas|unanchas', 'pachaas|pachas|pachchas',
  'ikyavan|ikyaavan|ikyawan|ikkyavan|ekyavan', 'baavan|bavan|bawan|baawan', 'tirpan|tirepan',
  'chauvan|chauwan|chovan', 'pachpan|pachapan', 'chhappan|chappan|chhapan', 'sattavan|sattaavan|sattawan|satavan',
  'atthavan|athavan|atthaavan|atthawan', 'unsath|unsaath|unsat', 'saath|sath', 'iksath|iksaath|eksath',
  'baasath|basath|baasaath', 'tirsath|tirsaath|tresath', 'chausath|chaunsath|chausaath|chosath',
  'painsath|pensath|painsaath', 'chhiyasath|chhiyaasath|chiyasath', 'sadsath|sarsath|sadsaath',
  'adsath|arsath|adsaath', 'unhattar|unattar|unhatar', 'sattar|satar', 'ikhattar|ikattar|ikhatar',
  'bahattar|bahatar|bahttar', 'tihattar|tihatar|tehattar', 'chauhattar|chauhatar|chohattar',
  'pachhattar|pachattar|pachahattar', 'chhihattar|chihattar|chhihatar', 'satattar|sathattar|satahattar',
  'athhattar|athattar|atthattar', 'unaasi|unasi|unyasi', 'assi|asi|assee', 'ikyaasi|ikyasi|ikkyasi',
  'bayaasi|bayasi|byasi', 'tiraasi|tirasi|tiryasi', 'chauraasi|chaurasi|chorasi', 'pachaasi|pachasi|pachchasi',
  'chhiyaasi|chhiyasi|chiyasi', 'sattaasi|sattasi|sataasi', 'atthaasi|atthasi|athasi|athaasi',
  'navaasi|navasi|nawasi|nawaasi', 'nabbe|nabbay|nave|nabe', 'ikyaanve|ikyanve|ikyanbe', 'baanve|banve|baanbe',
  'tiraanve|tiranve|tiranbe', 'chauraanve|chauranve|choranve', 'pachaanve|pachanve|pachchanve',
  'chhiyaanve|chhiyanve|chiyanve', 'sattaanve|sattanve|satanve', 'atthaanve|atthanve|athanve',
  'ninyaanve|ninyanve|ninanve', 'sau',
];

const EN_UNITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven',
  'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const EN_TENS = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };

/** Collapse spelling variants: chaalis/chalis/chaliis → chalis, chhattees → chatis. */
export function squash(word) {
  let s = String(word).toLowerCase()
    .replace(/chh/g, 'ch').replace(/w/g, 'v').replace(/z/g, 'j').replace(/q/g, 'k')
    .replace(/ee/g, 'i').replace(/oo/g, 'u');
  s = s.replace(/(.)\1+/g, '$1');
  s = s.replace(/([aeiou])h$/, '$1');
  return s;
}

const NUM = new Map();
const COLLISIONS = [];
function addNum(word, value) {
  const k = squash(word);
  if (NUM.has(k) && NUM.get(k) !== value) COLLISIONS.push(`${word}: ${NUM.get(k)} vs ${value}`);
  NUM.set(k, value);
}
HINDI.forEach((variants, n) => variants.split('|').forEach((w) => addNum(w, n)));
EN_UNITS.forEach((w, n) => addNum(w, n));
Object.entries(EN_TENS).forEach(([w, n]) => addNum(w, n));
addNum('hundred', 100);
export const _collisions = COLLISIONS;

export const hindiWord = (n) => (Number.isInteger(n) && n >= 0 && n <= 100 ? HINDI[n].split('|')[0] : String(n));

/* ---------- keywords ---------- */
const FIELD_WORDS = {
  chest: ['chhaati', 'chhati', 'chaati', 'chati', 'chhatee', 'seena', 'sina', 'sine', 'chest', 'bust', 'chhaatii'],
  kamar: ['kamar', 'kamr', 'kammar', 'kamara', 'waist', 'vaist'],
  baaju: ['baaju', 'baju', 'bazu', 'baazu', 'baajuu', 'aasteen', 'asteen', 'astin', 'sleeve', 'sleeves', 'baah', 'bahi'],
  lambai: ['lambai', 'lambaai', 'lambayi', 'lambaee', 'lanbai', 'lambaaii', 'length', 'lenth', 'lamba', 'lambi', 'lenght', 'height', 'hight', 'heigth', 'unchai', 'unchaai'],
  gala: ['gala', 'gale', 'galaa', 'neck', 'collar', 'kalar', 'kolar'],
};
const FIELD_KEY = new Map();
for (const [f, words] of Object.entries(FIELD_WORDS)) words.forEach((w) => FIELD_KEY.set(squash(w), f));

const CORRECTION = new Set(['nahi', 'nahin', 'nai', 'nahiin', 'sorry', 'sori', 'matlab', 'ruko', 'ruk', 'no', 'not', 'galat', 'actually', 'balki']
  .map(squash));
const FRAC_PRE = new Map([['saadhe', 0.5], ['sadhe', 0.5], ['sade', 0.5], ['sarhe', 0.5], ['saade', 0.5],
  ['sava', 0.25], ['sawa', 0.25], ['savaa', 0.25], ['paune', -0.25], ['pone', -0.25], ['paone', -0.25], ['pauney', -0.25]]
  .map(([k, v]) => [squash(k), v]));
const FIXED = new Map([['dedh', 1.5], ['der', 1.5], ['derh', 1.5], ['dhai', 2.5], ['dhaai', 2.5], ['adhai', 2.5],
  ['aadha', 0.5], ['adha', 0.5], ['half', 0.5]].map(([k, v]) => [squash(k), v]));
const HALF = new Set(['aadha', 'adha', 'half', 'aadhaa'].map(squash));
const POINT = new Set(['point', 'poin', 'dashamlav', 'dot', 'pt']);

/* ---------- Devanagari → Roman (with simple schwa deletion) ---------- */
const CONS = { 'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n', 'प': 'p',
  'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 'sh', 'ष': 'sh', 'स': 's',
  'ह': 'h', 'क़': 'k', 'ख़': 'kh', 'ग़': 'g', 'ज़': 'z', 'ड़': 'd', 'ढ़': 'dh', 'फ़': 'f', 'य़': 'y' };
const VOW = { 'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ii', 'उ': 'u', 'ऊ': 'uu', 'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o',
  'औ': 'au', 'ऑ': 'o', 'ऍ': 'e' };
const MATRA = { 'ा': 'aa', 'ि': 'i', 'ी': 'ii', 'ु': 'u', 'ू': 'uu', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au',
  'ॉ': 'o', 'ॅ': 'e' };
const NUKTA_MAP = { j: 'z', ph: 'f', k: 'k', kh: 'kh', g: 'g', d: 'd', dh: 'dh' };

function translitWord(word) {
  const ak = [];
  for (const ch of word) {
    const last = ak[ak.length - 1];
    if (CONS[ch]) ak.push({ c: CONS[ch], v: null, n: '' });
    else if (ch === '़') { if (last && NUKTA_MAP[last.c]) last.c = NUKTA_MAP[last.c]; }
    else if (MATRA[ch]) { if (last) last.v = MATRA[ch]; }
    else if (ch === '्') { if (last) last.v = ''; }
    else if (ch === 'ं' || ch === 'ँ') { if (last) last.n += 'n'; else ak.push({ c: '', v: '', n: 'n' }); }
    else if (ch === 'ः') { if (last) last.n += 'h'; }
    else if (VOW[ch]) ak.push({ c: '', v: VOW[ch], n: '' });
  }
  const has = (a) => a && a.v !== '';
  for (let i = ak.length - 1; i >= 0; i--) {
    const a = ak[i];
    if (!a.c || a.v !== null) continue;
    if (i === ak.length - 1 && ak.length > 1) a.v = '';
    else if (i > 0 && i < ak.length - 1 && !a.n && has(ak[i - 1]) && has(ak[i + 1])) a.v = '';
    else a.v = 'a';
  }
  return ak.map((a) => a.c + (a.v || '') + a.n).join('');
}

export function translit(text) {
  return String(text)
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/[ऀ-ॣ॰-ॿ]+/g, (w) => ` ${translitWord(w)} `);
}

/** Lowercase, Devanagari → Roman, strip punctuation, keep decimals. */
export function normalise(text) {
  let s = translit(text || '').toLowerCase();
  s = s.replace(/(\d)\s*½/g, '$1.5').replace(/(\d)\s*¼/g, '$1.25').replace(/(\d)\s*¾/g, '$1.75').replace(/½/g, ' half ');
  s = s.replace(/(\d),(\d{3})\b/g, '$1$2');
  s = s.replace(/(\d)\.(\d)/g, '$1\u0001$2');
  s = s.replace(/[^a-z0-9\u0001\s]/g, ' ').replace(/\u0001/g, '.');
  s = s.replace(/(\d)([a-z])/g, '$1 $2').replace(/([a-z])(\d)/g, '$1 $2');
  return s.replace(/\s+/g, ' ').trim();
}

export const tokenize = (text) => normalise(text).split(' ').filter(Boolean);

/* ---------- fuzzy helpers ---------- */
export function lev(a, b) {
  if (a === b) return 0;
  const dp = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

function fuzzyLookup(s, map) {
  if (s.length < 5) return undefined;
  let found;
  for (const [k, v] of map) {
    if (Math.abs(k.length - s.length) > 1 || lev(k, s) > 1) continue;
    if (found !== undefined && found !== v) return undefined; // ambiguous
    found = v;
  }
  return found;
}

const wordNumber = (s) => (NUM.has(s) ? NUM.get(s) : fuzzyLookup(s, NUM));

/* ---------- numbers ---------- */
function readBase(toks, i) {
  const t = toks[i];
  if (t == null) return null;
  if (/^\d+(\.\d+)?$/.test(t)) return { value: parseFloat(t), len: 1 };
  const s = squash(t);
  if (FIELD_KEY.has(s) || CORRECTION.has(s)) return null;
  if (EN_TENS[t] !== undefined) {
    const u = EN_UNITS.indexOf(toks[i + 1]);
    if (u > 0 && u < 10) return { value: EN_TENS[t] + u, len: 2 };
    return { value: EN_TENS[t], len: 1 };
  }
  const v = wordNumber(s);
  return v === undefined ? null : { value: v, len: 1 };
}

/** Reads one spoken number (with saadhe/sava/paune/dedh/point/half) starting at toks[i]. */
export function readNumber(toks, i) {
  const t = toks[i];
  if (t == null) return null;
  const s = squash(t);
  if (FRAC_PRE.has(s)) {
    const b = readBase(toks, i + 1);
    return b ? { value: b.value + FRAC_PRE.get(s), len: b.len + 1 } : null;
  }
  if (FIXED.has(s)) return { value: FIXED.get(s), len: 1 };
  const b = readBase(toks, i);
  if (!b) return null;
  let { value, len } = b;
  const n1 = toks[i + len] && squash(toks[i + len]);
  const n2 = toks[i + len + 1] && squash(toks[i + len + 1]);
  const n3 = toks[i + len + 2] && squash(toks[i + len + 2]);
  if (POINT.has(n1) && toks[i + len + 1] != null) {
    const d = /^\d+$/.test(toks[i + len + 1]) ? toks[i + len + 1] : wordNumber(n2);
    if (d !== undefined && d !== null && String(d).length <= 2) { value = parseFloat(`${Math.floor(value)}.${d}`); len += 2; }
  } else if (n1 === 'and' && n2 === 'a' && HALF.has(n3)) { value += 0.5; len += 3; }
  else if ((n1 === 'aur' || n1 === 'and') && HALF.has(n2)) { value += 0.5; len += 2; }
  else if (HALF.has(n1)) { value += 0.5; len += 1; }
  return { value, len };
}

/** Parses a phrase that is just one number, e.g. "paune do" → 1.75. */
export function parseNumberText(text) {
  const toks = tokenize(text);
  for (let i = 0; i < toks.length; i++) {
    const n = readNumber(toks, i);
    if (n) return n.value;
  }
  return null;
}

/* ---------- main measurement parser ---------- */
export function parse(text, opts = {}) {
  const unit = opts.unit || 'inch';
  const existing = opts.existing || {};
  const toks = tokenize(text);
  const out = { chest: null, kamar: null, baaju: null, lambai: null, gala: null };
  let cur = null;
  let fresh = false;
  let last = null;
  let correcting = false;
  let known = 0;
  for (let i = 0; i < toks.length;) {
    const s = squash(toks[i]);
    let field = FIELD_KEY.get(s);
    if (field) { cur = field; fresh = true; correcting = false; known++; i++; continue; }
    if (CORRECTION.has(s)) { correcting = true; known++; i++; continue; }
    const n = readNumber(toks, i);
    field = !n && s.length >= 5 ? fuzzyLookup(s, FIELD_KEY) : undefined;
    if (field) { cur = field; fresh = true; correcting = false; known++; i++; continue; }
    if (n) {
      let target = null;
      if (cur && fresh) target = cur;
      else if (correcting && last) target = last;
      else target = POSITIONAL.find((k) => out[k] == null && existing[k] == null) ?? null;
      if (target) { out[target] = n.value; last = target; }
      fresh = false;
      correcting = false;
      known += n.len;
      i += n.len;
      continue;
    }
    i++;
  }
  const flags = opts.askOnOdd === false ? [] : checkAll(out, unit);
  const ratio = toks.length ? known / toks.length : 0;
  const confidence = Math.max(0, Math.min(1, Math.round((ratio - 0.15 * flags.length) * 100) / 100));
  return { ...out, confidence, flags };
}

export const countFields = (r) => FIELDS.filter((f) => r[f] != null).length;

/** Picks the best of several recognition alternatives. */
export function parseBest(alts, opts) {
  let best = null;
  for (const a of alts.filter(Boolean)) {
    const r = parse(a, opts);
    const score = countFields(r) * 10 - r.flags.length * 3 + r.confidence;
    if (!best || score > best.score) best = { ...r, score, text: a };
  }
  return best;
}

/* ---------- voice commands ---------- */
export function parseCommand(text) {
  const toks = tokenize(text).map(squash);
  const hasNum = toks.some((t, i) => readNumber(toks, i));
  const has = (...w) => w.some((x) => toks.includes(squash(x)));
  if (has('dobara', 'dubara', 'repeat', 'again', 'phir', 'fir')) return 'repeat';
  if (has('sunao', 'sunaao', 'suna')) return 'readAloud';
  if (has('ready', 'taiyar', 'taiyaar', 'tayar')) return 'ready';
  if (hasNum) return null;
  if (has('haan', 'han', 'ha', 'haa', 'yes', 'sahi', 'thik', 'theek', 'ok', 'okay', 'save')) return 'confirm';
  if (has('nahi', 'nahin', 'no', 'galat')) return 'reject';
  return null;
}

/* ---------- names, garments, money, dates ---------- */
const HONORIFIC = new Set(['ji', 'jee', 'jii', 'bhai', 'bhaiya', 'bhaiyya', 'didi', 'sahab', 'saab', 'sahib', 'madam',
  'aunty', 'anti', 'uncle', 'behen', 'ben', 'bhabhi', 'mausi'].map(squash));

export function nameKey(name) {
  return tokenize(name).map(squash).filter((t) => !HONORIFIC.has(t)).join(' ');
}

export function matchCustomer(name, customers = []) {
  const k = nameKey(name);
  if (!k) return null;
  let best = null;
  for (const c of customers) {
    const ck = nameKey(c.name);
    if (!ck) continue;
    let d = lev(k, ck);
    if (k.length >= 3 && (ck.startsWith(k) || k.startsWith(ck))) d = Math.min(d, 1);
    if (!best || d < best.d) best = { c, d };
  }
  if (!best) return null;
  return best.d <= (k.length > 5 ? 2 : 1) ? best.c : null;
}

const GARMENTS = [
  ['Lehenga blouse', ['lehenga blouse', 'lahanga blouse', 'lehnga blouse', 'lahnga blauj', 'lahanga blauj']],
  ['Kurta pyjama', ['kurta pyjama', 'kurta pajama', 'kurta payjama']],
  ['Salwar suit', ['salwar suit', 'salvar suit', 'salwar kameez', 'salwar', 'salvar', 'shalwar']],
  ['Saree fall', ['saree fall', 'sari fall', 'saree', 'sari']],
  ['Blouse', ['blouse', 'blaus', 'blauj', 'blouj', 'blause', 'blaauz']],
  ['Kurti', ['kurti', 'kurtii']],
  ['Kurta', ['kurta', 'kurata']],
  ['Lehenga', ['lehenga', 'lehnga', 'lahanga', 'lahnga', 'lhnga', 'lahngaa']],
  ['Suit', ['suit', 'sut', 'soot']],
  ['Shirt', ['shirt', 'shart', 'sharat']],
  ['Pant', ['pant', 'pent', 'pants', 'patloon', 'patlun']],
  ['Sherwani', ['sherwani', 'shervani', 'sheravani']],
  ['Pathani', ['pathani', 'pathaani']],
  ['Frock', ['frock', 'frak', 'frok']],
  ['Coat', ['coat', 'kot', 'blazer']],
  ['Pyjama', ['pyjama', 'pajama', 'payjama']],
].map(([name, keys]) => [name, keys.map((k) => k.split(' ').map(squash))]);

export function findGarment(toks) {
  const sq = toks.map(squash);
  for (const [name, keys] of GARMENTS) {
    for (const key of keys) {
      for (let i = 0; i + key.length <= sq.length; i++) {
        if (key.every((w, j) => sq[i + j] === w)) return { name, start: i, len: key.length };
      }
    }
  }
  return null;
}

const HAZAR = new Set(['hazaar', 'hajar', 'hazar', 'hajaar', 'thousand'].map(squash));
const SAU = new Set(['sau', 'so', 'hundred'].map(squash));

export function parseAmount(input) {
  const toks = Array.isArray(input) ? input : tokenize(input);
  let total = 0;
  let cur = 0;
  let any = false;
  for (let i = 0; i < toks.length;) {
    const s = squash(toks[i]);
    if (SAU.has(s)) { total += (cur || 1) * 100; cur = 0; any = true; i++; continue; }
    if (HAZAR.has(s)) { total += (cur || 1) * 1000; cur = 0; any = true; i++; continue; }
    const n = readNumber(toks, i);
    if (n) { cur += n.value; any = true; i += n.len; continue; }
    i++;
  }
  return any ? Math.round(total + cur) : null;
}

const WEEKDAYS = [['ravivar', 'itvar', 'sunday'], ['somvar', 'monday'], ['mangalvar', 'mangal', 'tuesday'],
  ['budhvar', 'budh', 'wednesday'], ['guruvar', 'brihaspativar', 'thursday'], ['shukravar', 'shukra', 'friday'],
  ['shanivar', 'shani', 'saturday']].map((l) => l.map(squash));

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** "parson", "teen din mein", "agle hafte", "shukravaar", "15 tarikh" → ISO date. */
export function parseDelivery(input, now = new Date()) {
  const toks = Array.isArray(input) ? input : tokenize(input);
  const sq = toks.map(squash);
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const plus = (n) => { const d = new Date(base); d.setDate(d.getDate() + n); return iso(d); };
  const numBefore = (i) => { const n = i > 0 ? readNumber(toks, i - 1) : null; return n ? n.value : null; };
  for (let i = 0; i < sq.length; i++) {
    const s = sq[i];
    if (s === 'aj' || s === 'today') return plus(0);
    if (s === 'kal' || s === 'tomorow' || s === 'tomorrow') return plus(1);
    if (s === 'parson' || s === 'parso' || s === 'parsun') return plus(2);
    if (s === 'narson' || s === 'narso') return plus(3);
    const wd = WEEKDAYS.findIndex((l) => l.includes(s));
    if (wd >= 0) { let diff = (wd - base.getDay() + 7) % 7; if (diff === 0) diff = 7; return plus(diff); }
    if (['din', 'day', 'days', 'dino'].includes(s)) return plus(numBefore(i) ?? 3);
    if (['hafte', 'hafta', 'haftе', 'week', 'veek', 'hapte'].includes(s)) return plus((numBefore(i) ?? 1) * 7);
    if (['tarikh', 'tarik', 'date', 'tarek'].includes(s)) {
      const day = numBefore(i);
      if (day && day <= 31) {
        const d = new Date(base.getFullYear(), base.getMonth(), day);
        if (d < base) d.setMonth(d.getMonth() + 1);
        return iso(d);
      }
    }
  }
  return plus(7);
}

const FILLER = new Set(['naya', 'naye', 'nayi', 'new', 'order', 'ordar', 'odar', 'ka', 'ki', 'ke', 'hai', 'customer',
  'kapda', 'for', 'aur', 'and', 'name', 'naam', 'ek', 'liye', 'lie', 'ko', 'se', 'banana', 'bana', 'sil', 'silna',
  'ji ka', 'unka', 'inka', 'please', 'okay', 'ok'].map(squash));
const ADVANCE = new Set(['advance', 'advans', 'adavans', 'edvans', 'edvance', 'adwance', 'advanced', 'jama', 'agrim', 'adwans'].map(squash));
const TOTAL = new Set(['kul', 'total', 'daam', 'dam', 'silai', 'charge', 'rate', 'price', 'kimat', 'keemat'].map(squash));
const isDelivery = (s) => /^(deliv|diliv|dilev|delev|dlv)/.test(s) || s === 'tak';

const titleCase = (s) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/\b(Ji|Bhai|Didi|Sahab)\b/g, (m) => m.toLowerCase());

/** Pulls a 10-digit Indian mobile number out of speech ("number 98765 43210", "+91-98765-43210"). */
export function extractPhone(text) {
  const raw = String(text || '');
  const m = raw.match(/(?:\+?91[\s-]*)?(?:\d[\s-]*){10}/);
  if (!m) return { phone: '', rest: raw };
  const digits = m[0].replace(/\D/g, '').slice(-10);
  if (!/^[6-9]/.test(digits)) return { phone: '', rest: raw };
  return { phone: digits, rest: raw.replace(m[0], ' ').replace(/\b(number|nambar|mobile|phone|fon|no\.?)\b/gi, ' ') };
}

/** "naya order, Sunita ji, blouse, delivery parson, advance paanch sau" → order intro fields. */
export function parseIntro(text, customers = [], now = new Date()) {
  const { phone, rest } = extractPhone(text);
  const toks = tokenize(rest);
  const seg = { head: [], delivery: [], advance: [], total: [] };
  let cur = 'head';
  let sawDelivery = false;
  for (const t of toks) {
    const s = squash(t);
    if (isDelivery(s)) { cur = 'delivery'; sawDelivery = true; continue; }
    if (ADVANCE.has(s)) { cur = 'advance'; continue; }
    if (TOTAL.has(s)) { cur = 'total'; continue; }
    seg[cur].push(t);
  }
  const g = findGarment(seg.head);
  let head = seg.head;
  if (g) head = head.filter((_, i) => i < g.start || i >= g.start + g.len);
  const nameToks = head.filter((t) => !FILLER.has(squash(t)) && !/^\d+$/.test(t)).slice(0, 4)
    .map((t) => t.replace(/ii$/, 'i').replace(/aa$/, 'a').replace(/ii/g, 'ee'));
  const spoken = nameToks.join(' ');
  const match = spoken ? matchCustomer(spoken, customers) : null;
  return {
    name: match ? match.name : (spoken ? titleCase(spoken) : ''),
    customerId: match ? match.id : null,
    garment: g ? g.name : '',
    deliveryText: seg.delivery.join(' '),
    deliveryDate: sawDelivery ? parseDelivery(seg.delivery, now) : null,
    advance: seg.advance.length ? parseAmount(seg.advance) : null,
    total: seg.total.length ? parseAmount(seg.total) : null,
    phone,
  };
}

/* ---------- saying numbers back ---------- */
export function sayRoman(v) {
  if (v == null) return '';
  const i = Math.floor(v);
  const f = Math.round((v - i) * 100) / 100;
  if (f === 0) return hindiWord(i);
  if (f === 0.5) return i === 1 ? 'dedh' : i === 2 ? 'dhai' : `saadhe ${hindiWord(i)}`;
  if (f === 0.25) return `sava ${hindiWord(i)}`;
  if (f === 0.75) return `paune ${hindiWord(i + 1)}`;
  return String(v);
}

export function sayHindi(v) {
  if (v == null) return '';
  const i = Math.floor(v);
  const f = Math.round((v - i) * 100) / 100;
  if (f === 0) return String(i);
  if (f === 0.5) return i === 1 ? 'डेढ़' : i === 2 ? 'ढाई' : `साढ़े ${i}`;
  if (f === 0.25) return `सवा ${i}`;
  if (f === 0.75) return `पौने ${i + 1}`;
  return String(v);
}
