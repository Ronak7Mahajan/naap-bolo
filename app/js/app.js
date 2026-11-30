// Naap Bolo — router + screen rendering (13 screens, see design-reference/).
import * as store from './store.js';
import { listen, speak, stopSpeaking, canRecognise, voiceMode } from './speech.js';
import { parseBest, parseIntro, parseCommand, parseNumberText, parse, matchCustomer, sayRoman, sayHindi, hindiWord } from './parser.js';
import { FIELDS, LABELS, LABELS_HI, checkAll, flagKey, filled } from './validate.js';
import { buildMessage, waLink, rupees, normalisePhone } from './whatsapp.js';
import { setDemo, isDemo, nextDemoOrder } from './demo.js';
import { understand } from './ai.js';

const $app = document.getElementById('app');
const $toast = document.getElementById('toast');

/* ---------------- helpers ---------------- */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['ravivaar', 'somvaar', 'mangalvaar', 'budhvaar', 'guruvaar', 'shukravaar', 'shanivaar'];

function fmtNum(v) {
  const i = Math.floor(v);
  const f = Math.round((v - i) * 100) / 100;
  const frac = { 0.25: '¼', 0.5: '½', 0.75: '¾' }[f];
  if (f === 0) return String(i);
  return frac ? `${i || ''}${frac}` : String(Math.round(v * 10) / 10);
}
const unitOf = (o) => (o && o.unit) || store.settings().unit;
const fmt = (v, unit) => (v == null ? '—' : `${fmtNum(v)}${unit === 'cm' ? ' cm' : '″'}`);
const shortDate = (iso) => { if (!iso) return ''; const [, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]}`; };
function dayDiff(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const t = new Date(); t.setHours(0, 0, 0, 0);
  return Math.round((new Date(y, m - 1, d) - t) / 86400000);
}
function relDay(iso) {
  if (!iso) return '';
  const d = dayDiff(iso);
  if (d === 0) return 'aaj';
  if (d === 1) return 'kal';
  if (d === 2) return 'parson';
  if (d < 0) return `${-d} din late`;
  return shortDate(iso);
}
function deliveryLabel(o) {
  const rel = relDay(o.deliveryDate);
  if (!o.deliveryText) return rel;
  const t = o.deliveryText;
  return !o.deliveryDate || /\bbaje\b/i.test(t) ? cap(t) : `${cap(t)} (${shortDate(o.deliveryDate)})`;
}
function dueTag(o) {
  const d = dayDiff(o.deliveryDate);
  const time = (o.deliveryText || '').match(/(\d{1,2})\s*baje/);
  if (d === 0) return time ? `${time[1]} baje` : 'aaj';
  return relDay(o.deliveryDate);
}
const custName = (id) => (store.customer(id) || {}).name || 'Customer';

function toast(msg) {
  $toast.textContent = msg;
  $toast.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => $toast.classList.remove('show'), 2600);
}

/* ---------------- icons ---------------- */
const I = {
  mic: (s = 42) => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8"/></svg>`,
  back: () => '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  spool: () => '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h10l-2 4H9z"/><path d="M9 7h6v10H9z"/><path d="M7 21h10l-2-4H9z"/><path d="M9 10l6 2M9 13l6 2"/></svg>',
  stop: () => '<svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
  speaker: (s = 18) => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>`,
  keyboard: () => '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/></svg>',
  check: (s = 44, w = 3) => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`,
  needle: () => '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 21L19 5"/><ellipse cx="20" cy="4" rx="1.6" ry="2.6" transform="rotate(45 20 4)"/></svg>',
  wa: (s = 22) => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.4z"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2.2-1-1 .9a5 5 0 0 1-2.6-2.6l.9-1-1-2.2z"/></svg>`,
  replay: () => '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
  pause: () => '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
  rupee: () => '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 4h12M6 9h12M9 4c6 0 6 10 0 10H6l8 7"/></svg>',
};
const back = (to, light) => `<button class="round${light ? ' light' : ''}" data-act="go" data-arg="${to}" aria-label="Wapas">${I.back()}</button>`;
const strip = () => `<div class="tape topstrip">${isDemo() ? '<span class="demo-chip">DEMO</span>' : ''}</div>`;
const wave = () => '<svg class="wave" aria-hidden="true" width="300" height="44" viewBox="0 0 300 44"><path d="M0 22 Q 15 2, 30 22 T 60 22 T 90 22 Q 105 -2, 120 22 T 150 22 Q 165 42, 180 22 T 210 22 Q 225 6, 240 22 T 270 22 T 300 22" fill="none" stroke="#C2402A" stroke-width="2.5" stroke-dasharray="6 4" stroke-linecap="round"/></svg>';

/* ---------------- state ---------------- */
let draft = null;
const ui = {
  listening: false, interim: '', heard: '', preview: {}, fallback: false, fallbackWhy: '', padField: null, padBuf: '',
  accepted: new Set(), relistenField: null, ordersFilter: 'all', spokenSig: '', lastSaved: null, sentVia: 'wa',
  ctl: null, speaker: null, speakIdx: -1, speakDone: false, soundless: false, autoListen: false,
  confirmIntro: false, askField: null, skipped: new Set(), thinking: false, savedMode: 'new',
};

// Every order asks for these, one by one, until said or skipped.
const REQUIRED = ['chest', 'kamar', 'baaju', 'lambai', 'gala'];
let route = { name: 'home', args: [] };

function newDraft(extra = {}) {
  return {
    customerId: null, name: '', garment: '', measurements: {}, deliveryText: '', deliveryDate: null,
    advance: null, total: null, phone: '', unit: store.settings().unit, from: 'new', ...extra,
  };
}

function resetVoiceUi() {
  ui.interim = ''; ui.preview = {}; ui.fallback = !canRecognise() && !isDemo();
  ui.fallbackWhy = ui.fallback ? 'unsupported' : ''; ui.padBuf = ''; ui.spokenSig = '';
}

function stopAll() {
  if (ui.ctl) { const c = ui.ctl; ui.ctl = null; ui.listening = false; try { c.stop(); } catch (e) { /* ignore */ } }
  if (ui.speaker) { ui.speaker.cancel(); ui.speaker = null; }
  stopSpeaking();
}

/* ---------------- router ---------------- */
function parseHash() {
  const parts = (location.hash.replace(/^#\/?/, '') || 'home').split('/').map(decodeURIComponent);
  return { name: parts[0], args: parts.slice(1) };
}

function go(path, opts = {}) {
  stopAll();
  ui.autoListen = !!opts.listen;
  const h = `#/${path}`;
  if (location.hash !== h) history.pushState(null, '', h);
  route = parseHash();
  render(true);
}

window.addEventListener('popstate', () => { stopAll(); ui.autoListen = false; route = parseHash(); render(true); });

function render(entering = false) {
  const screen = SCREENS[route.name] || SCREENS.home;
  // keep focus + typed text across re-renders (interim speech updates re-render the screen)
  const a = document.activeElement;
  const keep = a && a.id && $app.contains(a) ? { id: a.id, value: a.value, s: a.selectionStart } : null;
  $app.classList.toggle('entering', entering);
  $app.innerHTML = screen.view(...route.args);
  if (keep) {
    const el = document.getElementById(keep.id);
    if (el) { el.focus(); if ('value' in el && keep.value !== undefined && el.value !== keep.value && el.dataset.keep !== undefined) el.value = keep.value; try { el.setSelectionRange(keep.s, keep.s); } catch (e) { /* ignore */ } }
  }
  if (entering) { $app.scrollTop = 0; if (screen.enter) screen.enter(...route.args); }
}

/* ---------------- voice flows ---------------- */
function startListening(kind, extra = {}) {
  stopAll();
  ui.listening = true;
  ui.interim = '';
  render();
  ui.ctl = listen({
    kind, ...extra,
    onInterim(text) { if (!ui.listening) return; ui.interim = text; if (kind === 'measure' || kind === 'field') ui.preview = previewFrom(text, kind, extra.field); render(); },
    onSoftFail() { if (!ui.fallback) { ui.fallback = true; ui.fallbackWhy = 'timeout'; render(); } },
    onFinal(text, alts) { ui.ctl = null; ui.listening = false; ui.preview = {}; HANDLERS[kind](text, alts, extra); },
    onError(reason) {
      ui.ctl = null; ui.listening = false; ui.preview = {};
      ui.fallback = true; ui.fallbackWhy = reason;
      // when embedded in the showcase site, let the page offer "open full screen"
      if (window.self !== window.top) { try { window.parent.postMessage({ type: 'naapbolo-mic', reason }, location.origin); } catch (e) { /* ignore */ } }
      if (kind === 'intro') toast('Awaaz nahi pakdi — naam likhiye');
      render();
    },
  });
}

function previewFrom(text, kind, field) {
  if (kind === 'field') {
    const r = parse(text, { existing: NO_POSITIONAL });
    const v = r[field] ?? parseNumberText(text);
    return v == null ? {} : { [field]: v };
  }
  const r = parse(text, { existing: draft ? draft.measurements : {}, unit: draft && draft.unit });
  const out = {};
  for (const f of FIELDS) if (r[f] != null) out[f] = r[f];
  return out;
}

const NO_POSITIONAL = { chest: 0, kamar: 0, baaju: 0, lambai: 0 };

const HANDLERS = {
  intro(text) {
    ui.heard = text;
    const cmd = parseCommand(text);
    const who = matchCustomer(text, store.customers());
    if (who && /pichl|purana|purane/i.test(text)) { go(`history/${who.id}`); return; }
    if (who && cmd === 'ready') {
      const o = store.ordersOf(who.id).find((x) => x.status === 'silai');
      if (o) { go(`ready/${o.id}`); return; }
    }
    applyIntro(text);
  },
  confirm(text) {
    ui.heard = text;
    const cmd = parseCommand(text);
    if (cmd === 'confirm') { confirmIntroYes(); return; }
    if (cmd === 'reject' || cmd === 'repeat') { confirmIntroNo(); return; }
    applyIntro(text); // they said a new name / garment instead
  },
  measure(text, alts) {
    ui.heard = text;
    const cmd = parseCommand(text);
    const m = draft.measurements;
    if (cmd === 'confirm' && filled(m).length && !openFlags().length && !missingFields().length) { go('summary'); return; }
    if (cmd === 'repeat') { go('relisten'); return; }
    applyMeasureText(alts && alts.length ? alts : [text]);
  },
  async field(text, alts, { field, inline }) {
    ui.heard = text;
    const cmd = parseCommand(text);
    if (inline && /\b(chhodo|chodo|skip|nahi pata|baad mein)\b/i.test(text)) { ui.skipped.add(field); nextStep(); return; }
    // keywords win ("kamar battis"); a bare number goes to the field being asked
    const r = parse(text, { unit: draft.unit, existing: NO_POSITIONAL });
    const got = [];
    for (const f of FIELDS) if (r[f] != null) { setM(f, r[f]); got.push(f); }
    if (!got.length) {
      const v = parseNumberText(text);
      if (v != null) { setM(field, v); got.push(field); }
    }
    if (!got.length && cmd !== 'confirm') {
      ui.thinking = true; render();
      const ai = await understand(text, 'field', { askedField: field });
      ui.thinking = false;
      if (ai) for (const f of FIELDS) if (ai.measurements[f] != null) { setM(f, ai.measurements[f]); got.push(f); }
    }
    if (!got.length) {
      toast('Number samajh nahi aaya — dobara boliye');
      render();
      if (inline) {
        speakThen({ roman: `${LABELS[field]} dobara boliye`, hi: `${LABELS_HI[field]} दोबारा बोलिए` }, () => {
          if (route.name === 'measure' && !ui.listening && !ui.fallback) startListening('field', { field, inline: true });
        });
      }
      return;
    }
    if (!inline) { go('measure'); return; }
    // per-measurement read-back: "Kamar 36." then the next question
    const said = got.map((f) => ({ roman: `${LABELS[f]} ${fmtNum(draft.measurements[f])}.`, hi: `${LABELS_HI[f]} ${sayHindi(draft.measurements[f])}।` }));
    nextStep({ roman: said.map((x) => x.roman).join(' '), hi: said.map((x) => x.hi).join(' ') });
  },
};

async function applyIntro(text) {
  if (!draft) draft = newDraft();
  const local = parseIntro(text, store.customers());
  // AI (when available) understands any garment and messy sentences; the local parser is the fallback
  ui.thinking = true; render();
  const ai = await understand(text, 'intro', { customers: store.customers().map((c) => c.name) });
  ui.thinking = false;
  if (route.name !== 'new') return;
  const name = (ai && ai.name) || local.name;
  if (name) {
    const match = matchCustomer(name, store.customers());
    draft.name = match ? match.name : name;
    draft.customerId = match ? match.id : null;
  }
  const garment = (ai && ai.garment) || local.garment;
  if (garment) draft.garment = cap(garment);
  const delText = local.deliveryText || (ai && ai.deliveryText) || '';
  if (delText) { draft.deliveryText = delText; draft.deliveryDate = local.deliveryDate || parseIntro(`delivery ${delText}`).deliveryDate; }
  const adv = local.advance ?? (ai ? ai.advance : null);
  const tot = local.total ?? (ai ? ai.total : null);
  if (adv != null) draft.advance = adv;
  if (tot != null) draft.total = tot;
  const phone = local.phone || (ai && ai.phone) || '';
  if (phone) draft.phone = phone;
  if (draft.name && draft.garment) { askIntroConfirm(); return; }
  const msg = draft.name ? `${draft.name} — kapda kya hai? Boliye: blouse, kurta, sherwani…` : 'Customer ka naam boliye';
  toast(msg);
  render();
  speakThen({ roman: msg, hi: draft.name ? `${draft.name} — कपड़ा क्या है?` : 'ग्राहक का नाम बोलिए' }, () => {
    if (route.name === 'new' && !ui.listening && !ui.fallback) startListening('intro');
  });
}

/** "Naam Imran bhai, kapda Sherwani — sahi hai?" then listens for haan / nahi. */
function askIntroConfirm() {
  ui.confirmIntro = true;
  render();
  const ph = draft.phone ? `, number ${draft.phone.replace(/(\d{5})(\d{5})/, '$1 $2')}` : '';
  const line = { roman: `Naam ${draft.name}, kapda ${draft.garment}${ph} — sahi hai?`, hi: `नाम ${draft.name}, कपड़ा ${draft.garment}${ph ? `, नंबर ${draft.phone.split('').join(' ')}` : ''} — सही है?` };
  speakThen(line, () => {
    if (route.name === 'new' && ui.confirmIntro && !ui.listening && !ui.fallback) startListening('confirm');
  });
}
function confirmIntroYes() { ui.confirmIntro = false; go('measure', { listen: true }); }
function confirmIntroNo() {
  ui.confirmIntro = false;
  draft.name = ''; draft.garment = ''; draft.customerId = null;
  render();
  speakThen({ roman: 'Theek hai, naam aur kapda phir se boliye', hi: 'ठीक है, नाम और कपड़ा फिर से बोलिए' }, () => {
    if (route.name === 'new' && !ui.listening) startListening('intro');
  });
}

/** Speak a line (if read-back is on), then run next. */
function speakThen(line, next) {
  if (ui.speaker) { ui.speaker.cancel(); ui.speaker = null; }
  if (!store.settings().readBack) { setTimeout(next, 250); return; }
  ui.speaker = speak([line], { onEnd: () => { ui.speaker = null; setTimeout(next, 200); } });
  if (ui.speaker.mode === 'none' && !ui.soundless) { ui.soundless = true; render(); }
}

const missingFields = () => (draft ? REQUIRED.filter((f) => draft.measurements[f] == null && !ui.skipped.has(f)) : []);

/**
 * Drives the measurement conversation: odd number? ask. Field missing? ask for it by voice.
 * All done? read everything back and wait for "Haan, sahi".
 */
function nextStep(prefix = null) {
  if (!draft || route.name !== 'measure') return;
  const flags = openFlags();
  if (flags.length) { ui.askField = null; render(); showCard(); ui.spokenSig = ''; readBackMeasure(); return; }
  const miss = missingFields()[0];
  if (miss) {
    ui.askField = miss;
    render(); showCard();
    const line = {
      roman: `${prefix ? `${prefix.roman} ` : ''}Ab ${LABELS[miss].toLowerCase()} boliye.`,
      hi: `${prefix ? `${prefix.hi} ` : ''}अब ${LABELS_HI[miss]} बोलिए।`,
    };
    speakThen(line, () => {
      if (route.name === 'measure' && ui.askField === miss && !ui.listening && !ui.fallback) startListening('field', { field: miss, inline: true });
    });
    return;
  }
  ui.askField = null;
  ui.spokenSig = '';
  render(); showCard();
  readBackMeasure();
}

function setM(field, v) {
  draft.measurements[field] = v;
  for (const k of [...ui.accepted]) if (k.startsWith(`${field}:`)) ui.accepted.delete(k);
}

async function applyMeasureText(alts) {
  const best = parseBest(alts, { existing: draft.measurements, unit: draft.unit });
  let got = 0;
  if (best) for (const f of FIELDS) if (best[f] != null) { setM(f, best[f]); got++; }
  if (!got) {
    ui.thinking = true; render();
    const ai = await understand(alts[0], 'measure');
    ui.thinking = false;
    if (ai) for (const f of FIELDS) if (ai.measurements[f] != null) { setM(f, ai.measurements[f]); got++; }
  }
  if (!got) toast('Naap samajh nahi aaya — “chhaati chaalis” jaise boliye');
  nextStep();
}

function showCard() {
  const card = $app.querySelector('.card');
  if (card) card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function openFlags() {
  if (!draft) return [];
  const s = store.settings();
  return checkAll(draft.measurements, draft.unit)
    .filter((f) => !ui.accepted.has(flagKey(f)))
    .filter((f) => s.askOnOdd || f.reason === 'range');
}

function confirmText(m, unit) {
  return filled(m).map((f) => `${LABELS[f]} ${fmt(m[f], unit)}`).join(', ');
}

function askQuestion(f) {
  const L = LABELS[f.field];
  if (f.alt != null) return { roman: `${cap(sayRoman(f.alt))} ya ${sayRoman(f.value)}?`, hi: `${LABELS_HI[f.field]} — ${sayHindi(f.alt)} या ${sayHindi(f.value)}?` };
  if (f.reason === 'kamarChest') return { roman: `Kamar ${fmtNum(f.value)}, chest se kaafi zyada — sahi hai?`, hi: `कमर ${sayHindi(f.value)}, छाती से काफ़ी ज़्यादा — सही है?` };
  return { roman: `${L} ${fmtNum(f.value)} — yeh ajeeb lag raha hai. Sahi hai?`, hi: `${LABELS_HI[f.field]} ${sayHindi(f.value)} — सही है?` };
}

function readBackMeasure() {
  if (!draft || ui.listening) return;
  const flags = openFlags();
  const m = draft.measurements;
  let line;
  if (flags.length) line = askQuestion(flags[0]);
  else if (filled(m).length) {
    line = {
      roman: `${confirmText(m, draft.unit)} — sahi hai?`,
      hi: `${filled(m).map((f) => `${LABELS_HI[f]} ${sayHindi(m[f])}`).join(', ')} — सही है?`,
    };
  }
  if (!line || ui.spokenSig === line.roman) return;
  ui.spokenSig = line.roman;
  if (!store.settings().readBack) return;
  ui.speaker = speak([line], { onEnd: () => { ui.speaker = null; } });
  if (ui.speaker.mode === 'none' && !ui.soundless) { ui.soundless = true; render(); }
}

/* ---------------- shared bits ---------------- */
function tapes(m, unit, { listening, flagged = [], sel = null, only = null } = {}) {
  const fields = only || FIELDS;
  const nextEmpty = fields.find((f) => m[f] == null);
  return fields.map((f) => {
    const v = m[f];
    const isFlag = flagged.includes(f);
    if (v == null) {
      if (f === 'gala' && !listening && sel !== 'gala') return '';
      const msg = listening && f === nextEmpty ? 'sun raha hoon…' : 'tap karke likho';
      return `<button class="trow" data-act="selField" data-arg="${f}"><span>${LABELS[f]}</span><div class="bar empty${sel === f ? ' sel' : ''}">${I.needle()}<i>${msg}</i></div></button>`;
    }
    const pct = Math.max(30, Math.min(100, (v / (unit === 'cm' ? 152 : 60)) * 100));
    return `<button class="trow" data-act="selField" data-arg="${f}" aria-label="${LABELS[f]} ${fmt(v, unit)}"><span>${LABELS[f]}</span><div class="bar tape${isFlag ? ' flag' : ''}${sel === f ? ' sel' : ''}" style="width:${pct}%"><b>${fmt(v, unit)}</b></div></button>`;
  }).join('');
}

function fallbackPanel(field) {
  if (!ui.fallback) return '';
  const why = {
    unsupported: 'Is browser mein awaaz nahi chalti — number likhiye',
    'not-allowed': 'Mic ki permission nahi mili — number likhiye',
    'service-not-allowed': 'Mic band hai — number likhiye',
    network: 'Internet nahi hai, awaaz nahi pakdi — number likhiye',
  }[ui.fallbackWhy] || (ui.fallbackWhy ? 'Awaaz nahi pakdi — number likhiye' : 'Likh ke bhi chalega');
  const pf = field || ui.padField || 'chest';
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((d) => `<button data-act="pad" data-arg="${d}">${d}</button>`).join('');
  return `<section class="fallback" aria-label="Type instead">
    <span class="warn">${why}</span>
    <div class="typerow"><input id="typeIn" data-keep class="inp" placeholder="jaise: chest 40 kamar 36" autocomplete="off" aria-label="Type instead">
      <button class="btn denim" data-act="typeSubmit">Likho</button></div>
    <span class="pad-for">Number pad: <b>${LABELS[pf]}</b>${ui.padBuf ? ` = ${esc(ui.padBuf)}` : ''}</span>
    <div class="pad">${keys}<button data-act="pad" data-arg="half">½</button><button data-act="pad" data-arg="del" aria-label="Mitao">⌫</button>
      <button class="wide" data-act="pad" data-arg="next">Agla →</button><button class="wide" data-act="pad" data-arg="clear">Saaf karo</button></div>
  </section>`;
}

/* ---------------- screens ---------------- */
const SCREENS = {};

SCREENS.home = {
  view() {
    const all = store.orders();
    if (!all.length) return SCREENS.empty.view();
    const now = new Date();
    const pending = all.filter((o) => o.status === 'silai').sort((a, b) => (a.deliveryDate || '').localeCompare(b.deliveryDate || ''));
    const dueToday = pending.filter((o) => dayDiff(o.deliveryDate) <= 0).length;
    const week = all.filter((o) => Date.now() - o.createdAt < 7 * 86400000).length;
    const list = pending.slice(0, 4);
    const first = list[0];
    const dotCls = ['', ' c1', ' c2'];
    return `<div class="screen paper">${strip()}
      <svg class="thread" aria-hidden="true" width="390" height="844" viewBox="0 0 390 844"><path d="M352 120 C 400 220, 300 300, 360 380 S 330 560, 250 600 S 200 650, 195 690" fill="none" stroke="#C2402A" stroke-width="2" stroke-linecap="round" stroke-dasharray="7 5"/></svg>
      <div class="body">
        <div class="head home"><div class="stack"><span class="brand">Naap Bolo</span><span class="kicker big">${DAYS[now.getDay()]} ka kaam, ${now.getDate()} ${MONTHS[now.getMonth()]}</span></div>
          <button class="round" data-act="go" data-arg="settings" aria-label="Settings">${I.spool()}</button></div>
        <div class="stats">
          <button class="stat a denim st-white" data-act="go" data-arg="orders"><b>${dueToday}</b><span>Aaj dena hai</span></button>
          <button class="stat b st-ink" data-act="go" data-arg="orders"><b>${week}</b><span>Is hafte ke order</span></button>
        </div>
        <div class="sec"><h2>Aaj kya dena hai</h2><span class="chalk">bolo: “pichla naap”</span></div>
        <div class="rows">${list.length ? list.map((o, i) => `<button class="row" data-act="go" data-arg="history/${o.customerId}/${o.id}">
            <span class="dot${dotCls[i % 3]}" aria-hidden="true"></span>
            <span class="who"><b>${esc(custName(o.customerId))}</b><span>${esc(o.garment)} · ${esc(o.note || deliveryLabel(o))}</span></span>
            <span class="tag tape">${esc(dueTag(o))}</span></button>`).join('')
    : '<div class="example">Sab kaam poora! Koi silai baaki nahi. 🎉</div>'}</div>
      </div>
      <div class="foot"><div class="dock denim st-white">
        <div class="chips">
          <button class="chip" data-act="newOrder">“Naya order, ${esc(first ? custName(first.customerId) : 'Sunita ji')}…”</button>
          ${first ? `<button class="chip" data-act="go" data-arg="history/${first.customerId}">“Pichla naap”</button><button class="chip" data-act="go" data-arg="ready/${first.id}">“Ready hai”</button>` : '<button class="chip" data-act="go" data-arg="orders">“Saare order”</button>'}
        </div>
        <div class="mic-wrap"><svg class="rings" aria-hidden="true" width="150" height="150" viewBox="0 0 150 150"><circle cx="75" cy="75" r="70" fill="none" stroke="#F2B705" stroke-width="2" stroke-dasharray="8 6" opacity="0.6"/><circle cx="75" cy="75" r="60" fill="none" stroke="#C2402A" stroke-width="2.5" stroke-dasharray="5 5"/><path d="M128 22 L 146 4" stroke="#E7E9F2" stroke-width="3" stroke-linecap="round"/></svg>
          <button class="mic" data-act="newOrder" data-arg="listen" aria-label="Bolna shuru karo">${I.mic()}</button></div>
        <span class="dock-note">dabao aur bolo</span>
      </div></div></div>`;
  },
};

SCREENS.empty = {
  view() {
    return `<div class="screen paper">${strip()}<div class="body">
      <div class="head home"><div class="stack"><span class="brand">Naap Bolo</span><span class="kicker big">swagat hai!</span></div>
        <button class="round" data-act="go" data-arg="settings" aria-label="Settings">${I.spool()}</button></div>
      <div class="empty">
        <svg aria-hidden="true" width="150" height="120" viewBox="0 0 150 120"><rect x="20" y="20" width="110" height="80" rx="4" fill="#FFFFFF" stroke="#8B8574" stroke-width="2" stroke-dasharray="6 5"/><path d="M36 48h78M36 64h60M36 80h40" stroke="#E2D8C3" stroke-width="4" stroke-linecap="round"/><path d="M110 8 L 140 38" stroke="#22306B" stroke-width="3" stroke-linecap="round"/><path d="M140 38 C 150 60, 120 70, 130 100" fill="none" stroke="#C2402A" stroke-width="2" stroke-dasharray="5 4"/></svg>
        <b>Abhi koi order nahi</b>
        <span>Mic dabaiye aur pehla order bol dijiye. Naam, kapda, naap — sab bolkar.</span>
      </div>
      <div class="examples"><span class="cap">aise boliye:</span>
        <div class="example">“Naya order, Sunita ji, blouse”</div>
        <div class="example">“Chest chhattees, kamar battees”</div>
        <div class="example">“Delivery parson, advance paanch sau”</div>
        <button class="link-btn" data-act="resetDemo">Sample dukaan dekhni hai? Demo data bharo</button>
      </div></div>
      <div class="foot"><div class="dock denim st-white">
        <button class="mic glow" style="width:96px;height:96px" data-act="newOrder" data-arg="listen" aria-label="Pehla order bolo">${I.mic(38)}</button>
        <span class="dock-note" style="font-size:26px">pehla order bolo</span>
      </div></div></div>`;
  },
};

SCREENS.new = {
  enter() {
    if (!draft) draft = newDraft();
    resetVoiceUi();
    ui.confirmIntro = false;
    if (ui.autoListen && !(draft.name && draft.garment)) startListening('intro');
  },
  view() {
    if (!draft) draft = newDraft();
    const d = draft;
    const m = d.measurements;
    const opts = store.customers().map((c) => `<option value="${esc(c.name)}">`).join('');
    const mi = (f) => `<div class="fld sm"><label for="m-${f}">${LABELS[f]}</label><input id="m-${f}" class="inp num" inputmode="decimal" data-bind="m.${f}" value="${m[f] ?? ''}" placeholder="—"></div>`;
    return `<div class="screen paper">${strip()}<div class="body">
      <div class="head">${back(d.editId ? 'summary' : 'home')}<div class="stack"><span class="kicker">${d.editId ? 'order badlo' : 'khaali parchi'}</span><span class="title">${d.editId ? 'Naam / kapda' : 'Naya order'}</span></div></div>
      ${ui.thinking ? '<div class="live-note">🤔 samajh raha hoon…</div>' : ''}
      ${ui.confirmIntro && !ui.thinking ? `<div class="card st-red" style="margin-top:14px"><span class="badge">sahi hai?</span>
        <div class="q"><span class="spk">${I.speaker()}</span><span>“Naam ${esc(d.name)}, kapda ${esc(d.garment)}${d.phone ? `, number ${esc(d.phone)}` : ''} — sahi hai?”</span></div>
        <div class="btns"><button class="btn denim" data-act="introYes">Haan, sahi</button><button class="btn out" data-act="introNo">Nahi, badlo</button></div></div>` : ''}
      ${ui.interim ? `<div class="live-note" aria-live="polite">${ui.listening ? '🎙 ' : ''}${esc(ui.interim)}</div>`
    : ui.fallback && ui.fallbackWhy ? `<div class="live-note" style="font-family:var(--body);font-size:16px;color:#C2402A">${ui.listening ? 'Awaaz nahi aa rahi — ' : 'Awaaz nahi pakdi — '}naam aur kapda likhiye, naap agle page pe.</div>`
    : ui.listening ? '<div class="live-note" aria-live="polite">🎙 sun raha hoon…</div>' : ''}
      <div class="form">
        <div class="fld"><label for="nName">Customer ka naam</label><input id="nName" data-keep class="inp" list="custList" data-bind="name" value="${esc(d.name)}" placeholder="bolo: “Sunita ji”" autocomplete="off"><datalist id="custList">${opts}</datalist></div>
        <div class="fld"><label for="nGarm">Kapda</label><input id="nGarm" data-keep class="inp" list="garmList" data-bind="garment" value="${esc(d.garment)}" placeholder="bolo: “blouse” / “kurta”" autocomplete="off">
          </div>
        <div class="fld"><label for="nPhone">WhatsApp number <span style="font-weight:400;color:#5A5F72">(bolo: “number 98765 43210”)</span></label><input id="nPhone" data-keep class="inp" inputmode="tel" data-bind="phone" value="${esc(d.phone || '')}" placeholder="98765 43210" autocomplete="off">
          <datalist id="garmList">${['Blouse', 'Kurta', 'Kurta pyjama', 'Salwar suit', 'Lehenga blouse', 'Shirt', 'Pant', 'Sherwani'].map((g) => `<option value="${g}">`).join('')}</datalist></div>
      </div>
      <span class="lbl m">Naap (${d.unit === 'cm' ? 'cm' : 'inch'})</span>
      <div class="grid2">${['chest', 'kamar', 'baaju', 'lambai'].map(mi).join('')}</div>
      <div class="grid3">
        <div class="fld sm"><label for="nDel">Delivery</label><input id="nDel" data-keep class="inp soft" data-bind="deliveryText" value="${esc(d.deliveryText)}" placeholder="“parson”"></div>
        <div class="fld sm"><label for="nAdv">Advance ₹</label><input id="nAdv" data-keep class="inp soft" inputmode="numeric" data-bind="advance" value="${d.advance ?? ''}" placeholder="“paanch sau”"></div>
        <div class="fld sm"><label for="nTot">Kul ₹</label><input id="nTot" data-keep class="inp soft" inputmode="numeric" data-bind="total" value="${d.total ?? ''}" placeholder="“baarah sau”"></div>
      </div>
      <div id="nextRow" style="margin:12px 22px 0;text-align:center"${d.name && d.garment && !ui.confirmIntro ? '' : ' hidden'}><button class="link-btn" data-act="go" data-arg="${d.editId ? 'summary' : 'measure'}">${d.editId ? 'Ho gaya → parchi dekho' : 'Aage chalo → naap check karo'}</button></div>
      </div>
      <div class="foot"><div class="dock denim st-white" style="padding:18px 20px 20px;gap:10px">
        <span class="dock-note sm">ek saath bolo: “naya order, Sunita ji, blouse”</span>
        <div class="dock-row">
          <button class="ghost" data-act="focus" data-arg="nName" aria-label="Keyboard se likho">${I.keyboard()}</button>
          <button class="mic md${ui.listening ? ' live' : ''}" data-act="newMic" aria-label="${ui.listening ? 'Bolna band karo' : 'Bolna shuru karo'}">${ui.listening ? I.stop() : I.mic(36)}</button>
          <span class="spacer52" aria-hidden="true"></span>
        </div>
        <span class="dock-sub">bolo ya likho — dono chalega</span>
      </div></div></div>`;
  },
};

SCREENS.measure = {
  enter() {
    if (!draft) { go('new'); return; }
    resetVoiceUi();
    ui.askField = null;
    if (ui.autoListen && !ui.fallback) startListening('measure');
    else nextStep();
  },
  view() {
    if (!draft) return '';
    const d = draft;
    const m = { ...d.measurements, ...ui.preview };
    const flags = ui.listening ? [] : openFlags();
    let card = '';
    if (!ui.listening && flags.length) {
      const f = flags[0];
      const q = askQuestion(f);
      const buttons = f.alt != null
        ? `<button class="btn denim" data-act="pick" data-arg="${f.field}|${f.alt}">${cap(sayRoman(f.alt))} · ${fmt(f.alt, d.unit)}</button>
           <button class="btn out" data-act="pick" data-arg="${f.field}|${f.value}">${cap(sayRoman(f.value))} · ${fmt(f.value, d.unit)}</button>`
        : `<button class="btn denim" data-act="accept" data-arg="${esc(flagKey(f))}">Haan, yahi hai</button>
           <button class="btn out" data-act="relisten" data-arg="${f.field}">Dobara bolo</button>`;
      card = `<div class="card st-red"><span class="badge">check karo!</span>
        <div class="q"><span class="spk">${I.speaker()}</span><span>“${esc(q.roman)}”</span></div>
        <div class="btns">${buttons}</div></div>`;
    } else if (ui.thinking) {
      card = '<div class="card"><div class="q"><span class="spk">🤔</span><span>samajh raha hoon…</span></div></div>';
    } else if (ui.askField) {
      const f = ui.askField;
      card = `<div class="card st-red"><span class="badge">${missingFields().length} baaki</span>
        <div class="q"><span class="spk">${I.speaker()}</span><span>${ui.listening ? `🎙 ${LABELS[f]} boliye…` : `“Ab ${LABELS[f].toLowerCase()} boliye”`}</span></div>
        <div class="btns">${ui.listening ? '<button class="btn out" data-act="stopListen">Ruko</button>' : `<button class="btn denim" data-act="askNow">${I.mic(20)} ${LABELS[f]} bolo</button>`}
          <button class="btn out" data-act="skipField" data-arg="${f}">Chhodo</button></div></div>`;
    } else if (!ui.listening && filled(d.measurements).length) {
      card = `<div class="card st-red"><span class="badge">check karo!</span>
        <button class="q" data-act="sayAgain" style="text-align:left"><span class="spk">${I.speaker()}</span><span>“${esc(confirmText(d.measurements, d.unit))} — sahi hai?”</span></button>
        ${ui.soundless ? '<span class="sound-note">🔇 Is phone mein awaaz (sound) nahi mili — upar padh lijiye</span>' : ''}
        <div class="btns"><button class="btn denim" data-act="go" data-arg="summary">Haan, sahi</button>
          <button class="btn out" data-act="relisten">Dobara bolo</button></div></div>`;
    }
    const said = ui.interim || ui.heard;
    return `<div class="screen paper">${strip()}<div class="body">
      <div class="head">${back('new')}<div class="stack"><span class="kicker">${d.editId ? 'order badlo' : d.from === 'reuse' ? 'wahi naap, naya order' : 'naya order'}</span><span class="title">${esc(d.name || 'Customer')} · ${esc(d.garment || 'Kapda')}</span></div></div>
      <div class="said denim st-white"><small>AAPNE BOLA</small><p class="${said ? '' : 'dim'}">“${esc(said || 'chhaati chaalis, kamar chhattis, baaju das…')}”</p></div>
      <div class="tapes">${tapes(m, d.unit, { listening: ui.listening, flagged: flags.map((f) => f.field), sel: ui.fallback ? (ui.padField || ui.askField || 'chest') : ui.askField })}</div>
      ${card}
      ${fallbackPanel()}
      </div>
      <div class="foot listen-foot">
        ${ui.listening ? wave() : ''}
        ${ui.listening
    ? `<button class="mic sm live" data-act="stopListen" aria-label="Bolna band karo aur aage chalo">${I.stop()}</button><span class="cap">haath free rakho, bas bolte raho</span>`
    : `<div class="dock-row">
             ${ui.fallback ? '<span class="spacer52" aria-hidden="true"></span>' : `<button class="ghost ink" data-act="showPad" aria-label="Type karo">${I.keyboard()}</button>`}
             <button class="mic sm" data-act="listen" data-arg="measure" aria-label="Naap bolo">${I.mic(32)}</button>
             <span class="spacer52" aria-hidden="true"></span></div>
           <span class="cap">${filled(d.measurements).length ? 'aur bolna hai? dabao' : 'dabao aur naap bolo'}</span>`}
      </div></div>`;
  },
};

SCREENS.relisten = {
  enter() {
    if (!draft) { go('new'); return; }
    resetVoiceUi();
    const f = relistenField();
    ui.padField = f;
    if (!ui.fallback) startListening('field', { field: f });
  },
  view() {
    if (!draft) return '';
    const d = draft;
    const f = relistenField();
    const m = d.measurements;
    const pv = ui.preview[f];
    const others = FIELDS.filter((x) => x !== f && m[x] != null);
    return `<div class="screen paper">${strip()}<div class="body">
      <div class="head">${back('measure')}<div class="stack"><span class="kicker">sirf ek naap dobara</span><span class="title">${esc(d.name || 'Customer')} · ${esc(d.garment || 'Kapda')}</span></div></div>
      ${others.length ? `<div class="mini">${tapes(m, d.unit, { only: others })}</div>` : ''}
      <div class="focus">
        <span class="k">${LABELS[f].toLowerCase()}</span>
        <span class="v">${pv != null ? fmt(pv, d.unit) : `__${d.unit === 'cm' ? '' : '″'}`}</span>
        <span class="s">${ui.listening ? `${LABELS[f]} ka naap dobara boliye…` : `${LABELS[f]} ke liye mic dabaiye`}</span>
        ${m[f] != null ? `<span class="p">pehle suna tha: ${fmt(m[f], d.unit)}</span>` : ''}
      </div>
      <div class="fieldpick" role="group" aria-label="Kaunsa naap">${FIELDS.map((x) => `<button class="${x === f ? 'on' : ''}" data-act="pickRelisten" data-arg="${x}">${LABELS[x]}</button>`).join('')}</div>
      ${fallbackPanel(f)}
      </div>
      <div class="foot listen-foot">
        ${ui.listening ? wave() : ''}
        <div class="dock-row">
          <span class="spacer52" aria-hidden="true"></span>
          ${ui.listening
    ? `<button class="mic sm live" data-act="stopListen" aria-label="Bolna band karo">${I.stop()}</button>`
    : `<button class="mic sm" data-act="listen" data-arg="field" aria-label="Phir se bolo">${I.mic(32)}</button>`}
          <button class="round" style="width:52px;height:52px;border-radius:26px" data-act="go" data-arg="measure" aria-label="Ho gaya, aage chalo">${I.check(24, 2.6)}</button>
        </div>
        <span class="cap">bolo: “${LABELS[f].toLowerCase()} ${sayRoman(m[f] ?? 32)}”</span>
        ${ui.fallback ? '' : '<button class="link-btn" data-act="showPad" style="min-height:36px">⌨ Type karo</button>'}
      </div></div>`;
  },
};

function relistenField() {
  if (ui.relistenField) return ui.relistenField;
  const fl = openFlags();
  if (fl.length) return fl[0].field;
  return FIELDS.find((f) => draft.measurements[f] == null) || 'chest';
}

function summaryLines(d) {
  const m = d.measurements;
  const del = d.deliveryDate ? deliveryLabel(d) : '';
  const roman = [`${d.name || 'Customer'}, ${(d.garment || 'kapda').toLowerCase()}`, del, d.advance ? `${rupees(d.advance)} advance` : ''].filter(Boolean).join(', ');
  const hi = [`${d.name || ''}, ${d.garment || ''}`, ...filled(m).map((f) => `${LABELS_HI[f]} ${sayHindi(m[f])}`),
    del, d.advance ? `${d.advance} रुपये एडवांस` : ''].filter(Boolean).join(', ');
  return { roman: `${roman}. Save karoon?`, hi: `${hi}. सेव करूँ?` };
}

SCREENS.summary = {
  enter() {
    if (!draft) { go('home'); return; }
    if (store.settings().readBack) {
      ui.speaker = speak([summaryLines(draft)], { onEnd: () => { ui.speaker = null; } });
      ui.soundless = ui.speaker.mode === 'none';
      if (ui.soundless) render();
    }
  },
  view() {
    if (!draft) return '';
    const d = draft;
    const m = d.measurements;
    const bal = d.total != null ? Math.max(0, d.total - (d.advance || 0)) : null;
    const line = summaryLines(d);
    return `<div class="screen paper">${strip()}<div class="body">
      <div class="head">${back('measure')}<div class="stack"><span class="kicker">ek baar dekh lo</span><span class="title">Order parchi</span></div></div>
      <div class="slip">
        <div class="top">${d.name ? `<b>${esc(d.name)}</b>` : '<input id="sName" data-keep class="inp" data-bind="name" placeholder="Customer ka naam" style="height:40px">'}<span>${esc(d.garment || 'Kapda')}</span></div>
        <div class="mgrid">${filled(m).map((f) => `<div class="mline"><span>${LABELS[f]}</span><b>${fmt(m[f], d.unit)}</b></div>`).join('') || '<div class="mline"><span>Naap</span><b>—</b></div>'}</div>
        <div class="kv"><span>Delivery</span><b>${esc(d.deliveryDate ? deliveryLabel(d) : `${shortDate(store.todayISO(7))} (ek hafta)`)}</b></div>
        <div class="kv"><span>Advance</span><b>${d.advance != null ? rupees(d.advance) : '—'}</b></div>
        ${d.total != null ? `<div class="kv"><span>Kul · Baaki</span><b>${rupees(d.total)} · ${rupees(bal)}</b></div>` : ''}
      </div>
      <button class="speaker" data-act="sayAgain" aria-label="Phir se suno"><span class="spk">${I.speaker()}</span><span>“${esc(line.roman)}”</span></button>
      ${ui.soundless ? '<div style="margin:6px 22px 0" class="sound-note">🔇 Sound nahi mili — upar padh ke check kijiye</div>' : ''}
      </div>
      <div class="foot actions">
        <button class="btn big denim st-white" data-act="save">${d.editId ? 'Haan, update karo' : 'Haan, save karo'}</button>
        <div class="btns"><button class="btn out" data-act="relisten">Naap badlo</button><button class="btn out" data-act="go" data-arg="new">Naam / kapda badlo</button></div>
      </div></div>`;
  },
};

SCREENS.saved = {
  view() {
    const o = store.order(ui.lastSaved);
    const name = o ? custName(o.customerId) : '';
    return `<div class="screen paper">${strip()}<div class="body">
      <div class="hero">
        <div class="okbadge denim st-white">${I.check(48)}</div>
        <h1>${ui.savedMode === 'edit' ? 'Order update ho gaya' : 'Order save ho gaya'}</h1>
        <span>${o ? `${esc(name)} ka ${esc(o.garment.toLowerCase())}, ${esc(deliveryLabel(o))}` : ''}</span>
      </div>
      <div class="ribbon tape">Delivery list mein jud gaya</div>
      </div>
      <div class="foot actions">
        <button class="btn big denim st-white" data-act="newOrder" data-arg="listen">${I.mic(22)} Agla naya order</button>
        <div class="btns"><button class="btn out" data-act="go" data-arg="home">Home pe jao</button><button class="btn out" data-act="go" data-arg="orders">Saare order</button></div>
      </div></div>`;
  },
};

SCREENS.orders = {
  view() {
    const all = store.orders();
    const f = ui.ordersFilter;
    const q = (ui.ordersQuery || '').trim().toLowerCase();
    const hit = (o) => !q || `${custName(o.customerId)} ${o.garment}`.toLowerCase().includes(q);
    const list = all.filter((o) => (f === 'all' || o.status === f) && hit(o)).sort((a, b) => {
      if (a.status !== b.status) return a.status === 'silai' ? -1 : 1;
      return a.status === 'silai' ? (a.deliveryDate || '').localeCompare(b.deliveryDate || '') : b.createdAt - a.createdAt;
    });
    const tab = (k, label) => `<button class="${f === k ? 'on denim' : ''}" data-act="filter" data-arg="${k}" aria-pressed="${f === k}">${label}</button>`;
    return `<div class="screen paper">${strip()}<div class="body">
      <div class="head">${back('home')}<div class="stack"><span class="kicker">dukaan ki diary</span><span class="title">Saare order · ${all.length}</span></div></div>
      <div class="tabs">${tab('all', 'Sab')}${tab('silai', 'Silai chal rahi')}${tab('ready', 'Ready')}</div>
      ${all.length > 3 ? `<div style="margin:12px 22px 0"><input id="oSearch" data-keep class="inp" type="search" placeholder="🔍 naam ya kapda dhoondho" value="${esc(ui.ordersQuery || '')}" aria-label="Order dhoondho"></div>` : ''}
      <div class="olist">${list.length ? list.map((o, i) => `<button class="row" data-act="go" data-arg="history/${o.customerId}/${o.id}">
          <span class="dot${o.status === 'ready' ? ' ok' : ['', ' c1', ' c2'][i % 3]}" aria-hidden="true"></span>
          <span class="who"><b>${esc(custName(o.customerId))} · ${esc(o.garment)}</b><span>${o.status === 'ready' ? `ready · ${esc(shortDate(o.deliveryDate))}` : esc(deliveryLabel(o))}</span></span>
          <span class="pill${o.status === 'ready' ? ' ready' : ''}">${o.status}</span></button>`).join('')
    : `<div class="example">${all.length ? 'Is list mein abhi kuch nahi.' : 'Abhi koi order nahi. Neeche mic dabaiye.'}</div>`}</div>
      </div>
      <div class="foot cta"><button class="btn tape st-ink" data-act="newOrder" data-arg="listen">${I.mic(22)} Naya order bolo</button></div></div>`;
  },
};

function historyData(cid, oid) {
  const c = store.customer(cid);
  const list = store.ordersOf(cid);
  const o = list.find((x) => x.id === oid) || list[0] || null;
  let prev = null;
  if (o) {
    const older = list.filter((x) => x.createdAt < o.createdAt);
    prev = older.find((x) => x.garment === o.garment) || older[0] || null;
  }
  return { c, list, o, prev };
}

SCREENS.history = {
  view(cid, oid) {
    const { c, list, o, prev } = historyData(cid, oid);
    if (!c) return `<div class="screen paper">${strip()}<div class="body"><div class="head">${back('home')}</div><div class="empty"><b>Customer nahi mila</b></div></div></div>`;
    const since = c.since || (list.length ? new Date(list[list.length - 1].createdAt).getFullYear() : new Date().getFullYear());
    const u = unitOf(o);
    const lines = o ? filled(o.measurements).map((f) => {
      const v = o.measurements[f];
      const pv = prev && prev.measurements[f];
      const diff = pv != null && pv !== v ? `<span class="was">pehle ${fmtNum(pv)} →</span>` : '';
      return `<div class="mline"><span>${LABELS[f]}</span><span>${diff}<b>${fmt(v, u)}</b></span></div>`;
    }).join('') : '';
    return `<div class="screen paper">${strip()}<div class="body">
      <div class="head">${back('home')}<span class="kicker" style="font-size:21px">bola: “${esc(c.name)} ka pichla naap”</span></div>
      <div class="cust denim st-white"><span class="av" aria-hidden="true">${esc(c.name.trim()[0] || '?')}</span>
        <div><b>${esc(c.name)}</b><small>${list.length} order · ${since} se customer${c.phone ? ` · ${esc(c.phone)}` : ''}</small></div></div>
      ${o ? `<button class="readout tape st-ink" data-act="go" data-arg="speaking/${c.id}/${o.id}">${I.speaker(22)} Bolkar sunao</button>` : ''}
      ${list.length > 1 ? `<div class="ochips">${list.map((x) => `<button class="${o && x.id === o.id ? 'on' : ''}" data-act="go" data-arg="history/${c.id}/${x.id}">${esc(x.garment)} · ${shortDate(new Date(x.createdAt).toISOString().slice(0, 10))}</button>`).join('')}</div>` : ''}
      ${o ? `<div class="slip"><div class="slip-cap">${I.needle()}<span>${esc(o.garment.toLowerCase())} ka naap · ${esc(o.deliveryText ? cap(o.deliveryText) : shortDate(o.deliveryDate))}</span></div>
        <div>${lines || '<div class="mline"><span>Naap</span><b>—</b></div>'}</div>
        <div class="kv"><span>Haal</span><b><span class="pill${o.status === 'ready' ? ' ready' : ''}">${o.status}</span></b></div></div>`
    : '<div class="example" style="margin:20px 22px 0">Is customer ka abhi koi order nahi.</div>'}
      </div>
      <div class="foot actions">${o ? `<div class="btns"><button class="btn out" data-act="editOrder" data-arg="${o.id}">✏️ Badlo</button><button class="btn redline" data-act="deleteOrder" data-arg="${o.id}">🗑 Hatao</button></div>` : ''}<div class="btns">
        <button class="btn out" data-act="reuse" data-arg="${c.id}|${o ? o.id : ''}">Wahi naap lo</button>
        ${o ? `<button class="btn denim st-white" data-act="go" data-arg="ready/${o.id}">${o.status === 'ready' ? 'Message dobara' : 'Ready hai'}</button>` : `<button class="btn denim st-white" data-act="newOrder">Naya order</button>`}
      </div></div></div>`;
  },
};

function speakingLines(o) {
  const name = custName(o.customerId);
  const u = unitOf(o);
  const when = o.deliveryText ? `, ${o.deliveryText.replace(/ se pehle$/i, '')} wala` : '';
  const unitHi = u === 'cm' ? 'सेंटीमीटर' : 'इंच';
  return [
    { roman: `${name}, ${o.garment.toLowerCase()}${when}.`, hi: `${name}, ${o.garment}${when}.` },
    ...filled(o.measurements).map((f) => ({ roman: `${LABELS[f]} ${sayRoman(o.measurements[f])}.`, hi: `${LABELS_HI[f]} ${sayHindi(o.measurements[f])} ${unitHi}.` })),
  ];
}

SCREENS.speaking = {
  enter(cid, oid) {
    const o = store.order(oid);
    if (!o) return;
    ui.speakIdx = -1;
    ui.speakDone = false;
    ui.speaker = speak(speakingLines(o), {
      onLine: (i) => { ui.speakIdx = i; render(); },
      onEnd: () => { ui.speakDone = true; ui.speakIdx = 99; ui.speaker = null; render(); },
    });
    ui.soundless = ui.speaker.mode === 'none';
    render();
  },
  view(cid, oid) {
    const o = store.order(oid);
    if (!o) return `<div class="screen denim">${strip()}<div class="head">${back(`history/${cid}`, true)}</div></div>`;
    const lines = speakingLines(o);
    const bars = [14, 34, 22, 44, 26, 38, 16].map((h, i) => `<i style="height:${h}px;animation-delay:${i * 0.11}s"></i>`).join('');
    return `<div class="screen denim speaking">${strip()}<div class="body">
      <div class="head" style="padding:20px 26px 0">${back(`history/${cid}/${oid}`, true)}<span class="kicker" style="color:#F2B705;font-size:22px">${ui.speakDone ? 'bas, itna hi naap' : 'phone bol raha hai…'}</span></div>
      <div class="lines">${lines.map((l, i) => `<span class="${i < ui.speakIdx ? 'done' : i === ui.speakIdx ? 'now' : ''}">${esc(l.roman)}</span>`).join('')}</div>
      ${ui.soundless ? '<p style="margin:18px 30px 0;color:#F2B705;font-weight:700">🔇 Is phone mein awaaz nahi mili — padh lijiye</p>' : ''}
      </div>
      <div class="foot speak-foot">
        <div class="eq${ui.speakDone || ui.soundless ? ' off' : ''}" aria-hidden="true">${bars}</div>
        <div class="dock-row">
          <button class="ghost" style="width:56px;height:56px;border-radius:28px" data-act="replay" aria-label="Phir se suno">${I.replay()}</button>
          <button class="mic sm" style="width:80px;height:80px" data-act="go" data-arg="history/${cid}/${oid}" aria-label="Band karo">${I.pause()}</button>
          <span style="width:56px" aria-hidden="true"></span>
        </div>
      </div></div>`;
  },
};

function readyMessage(o) {
  return buildMessage({
    shopName: store.settings().shopName, customerName: custName(o.customerId), garment: o.garment,
    readyDate: store.todayISO(), balance: store.balance(o),
  });
}

SCREENS.ready = {
  view(oid) {
    const o = store.order(oid);
    if (!o) return `<div class="screen paper">${strip()}<div class="body"><div class="head">${back('home')}</div><div class="empty"><b>Order nahi mila</b></div></div></div>`;
    const c = store.customer(o.customerId) || {};
    const others = store.orders().filter((x) => x.status === 'silai' && x.id !== o.id).length;
    const bal = store.balance(o);
    const msg = readyMessage(o);
    const s = store.settings();
    return `<div class="screen paper">${strip()}<div class="body">
      <div class="head">${back(`history/${o.customerId}/${o.id}`)}<span class="kicker" style="font-size:21px">bola: “${esc(c.name)} ka ready hai”</span></div>
      <div class="hero" style="margin-top:20px">
        <div class="okbadge denim st-white" style="width:88px;height:88px">${I.check(40)}</div>
        <h1>${esc(o.garment)} ready hai</h1>
        <span>ek silai poori, ${others ? `${hindiWord(others)} baaki` : 'aur koi baaki nahi'}</span>
      </div>
      <div class="money">
        <div class="mrow"><span aria-hidden="true">${I.rupee()}</span><span>Kul</span><b>${o.total != null ? rupees(o.total) : '—'}</b></div>
        <div class="mrow"><span aria-hidden="true">${I.rupee()}</span><span>Advance</span><b>${rupees(o.advance || 0)}</b></div>
        <div class="mrow tape"><span aria-hidden="true">${I.rupee()}</span><span>Baaki</span><b>${bal != null ? rupees(bal) : '—'}</b></div>
      </div>
      ${normalisePhone(c.phone) ? '' : `<div class="phone"><div class="fld"><label for="rPhone" class="lbl">Customer ka WhatsApp number</label><input id="rPhone" data-keep class="inp" inputmode="tel" placeholder="98765 43210" data-bindc="${c.id}"></div></div>`}
      <div class="msg"><span class="cap">customer ko message</span><div class="bubble">${esc(msg)}</div></div>
      </div>
      <div class="foot actions">
        <a class="btn big wa" href="${esc(waLink(c.phone, msg))}" target="_blank" rel="noopener" data-act="sendWA" data-arg="${o.id}">${I.wa()} WhatsApp pe bhejo</a>
        ${s.autoWhatsApp ? '' : `<button class="btn out" data-act="markReady" data-arg="${o.id}">Sirf ready mark karo</button>`}
        <button class="link-btn" data-act="go" data-arg="home">agla order dekho →</button>
      </div></div>`;
  },
};

SCREENS.sent = {
  view(oid) {
    const o = store.order(oid);
    if (!o) return `<div class="screen paper">${strip()}<div class="head">${back('home')}</div></div>`;
    const t = new Date();
    const bal = store.balance(o);
    const viaWA = ui.sentVia === 'wa';
    return `<div class="screen paper">${strip()}<div class="body">
      <div class="head">${back(`ready/${o.id}`)}<span class="kicker" style="font-size:21px">${viaWA ? 'message chala gaya' : 'ready ho gaya'}</span></div>
      <div class="msg" style="margin-top:26px">
        <div class="bubble big">${esc(readyMessage(o))}</div>
        <span class="sent-meta">${viaWA ? `${I.wa(16)} WhatsApp pe bheja` : 'Ready mark kiya'} · ${t.getHours()}:${String(t.getMinutes()).padStart(2, '0')}</span>
      </div>
      <div class="ticks">
        <div class="tick"><span class="denim">${I.check(18, 3)}</span><span>Order “ready” mein chala gaya</span></div>
        <div class="tick"><span class="tape"></span><span>${bal ? `Baaki ${rupees(bal)} yaad rakhenge` : 'Koi paisa baaki nahi'}</span></div>
      </div></div>
      <div class="foot actions">
        <button class="btn big denim st-white" data-act="go" data-arg="home">Agla order dekho</button>
        <button class="btn out" data-act="go" data-arg="orders">Saare order</button>
      </div></div>`;
  },
};

SCREENS.settings = {
  view() {
    const s = store.settings();
    const chip = (key, val, label, cls = 'denim') => `<button class="${s[key] === val ? `on ${cls}` : ''}" data-act="setting" data-arg="${key}|${val}" aria-pressed="${s[key] === val}">${label}</button>`;
    const tog = (key, label) => `<label class="toggle">${label}<input type="checkbox" data-toggle="${key}" ${s[key] ? 'checked' : ''}></label>`;
    return `<div class="screen paper">${strip()}<div class="body">
      <div class="head">${back('home')}<div class="stack"><span class="kicker">dukaan ki baatein</span><span class="title">Settings</span></div></div>
      <div class="form"><div class="fld"><label for="shop">Dukaan ka naam</label><input id="shop" data-keep class="inp" value="${esc(s.shopName)}" placeholder="Dukaan ka naam"></div></div>
      <span class="lbl m">Bolne ki bhasha</span>
      <div class="chiprow">${chip('language', 'hi-en', 'Hindi + English')}<button data-act="soon" data-arg="Marathi">Marathi</button><button data-act="soon" data-arg="Tamil">Tamil</button><button data-act="soon" data-arg="Gujarati">Gujarati</button></div>
      <span class="lbl m">Naap ki unit</span>
      <div class="chiprow">${chip('unit', 'inch', 'Inch', 'tape')}${chip('unit', 'cm', 'Cm', 'tape')}</div>
      <div class="toggles">${tog('readBack', 'Har naap bolkar dohraao')}${tog('askOnOdd', 'Ajeeb naap pe poochho')}${tog('autoWhatsApp', 'Ready pe WhatsApp bhejo')}${tog('demo', 'Demo mode (bina mic)')}</div>
      <div class="danger">
        <button class="btn out" data-act="resetDemo">Reset demo data</button>
        <button class="btn out" data-act="exportData">Export data</button>
        <button class="btn redline" data-act="clearAll" style="grid-column:span 2">Clear data (saara mitao)</button>
      </div>
      <p class="version">Mic: ${canRecognise() ? 'chalega ✓' : 'is browser mein nahi — typing chalegi'} · Awaaz: ${{ hi: 'Hindi ✓', en: 'English', none: 'nahi mili' }[voiceMode()]} · Sab data isi phone mein rehta hai.</p>
      </div>
      <div class="foot actions"><button class="btn big denim st-white" data-act="saveSettings">Save karo</button></div></div>`;
  },
};

/* ---------------- actions ---------------- */
const ACTIONS = {
  go: (arg) => go(arg),
  focus: (id) => { const el = document.getElementById(id); if (el) el.focus(); },
  newOrder(arg) { draft = newDraft(); ui.accepted.clear(); ui.skipped = new Set(); ui.heard = ''; ui.relistenField = null; go('new', { listen: arg === 'listen' }); },
  newMic() {
    if (ui.listening) { ui.ctl && ui.ctl.stop(); return; }
    if (draft && draft.name && draft.garment) { go('measure', { listen: true }); return; }
    startListening('intro');
  },
  listen(kind) {
    if (kind === 'field') startListening('field', { field: relistenField() });
    else startListening('measure');
  },
  stopListen() { if (ui.ctl) ui.ctl.stop(); },
  introYes() { stopAll(); confirmIntroYes(); },
  introNo() { stopAll(); confirmIntroNo(); },
  askNow() { if (ui.askField) startListening('field', { field: ui.askField, inline: true }); },
  skipField(f) { stopAll(); ui.skipped.add(f); nextStep(); },
  editOrder(oid) {
    const o = store.order(oid);
    if (!o) return;
    const c = store.customer(o.customerId);
    draft = newDraft({
      editId: o.id, customerId: o.customerId, name: c ? c.name : '', garment: o.garment, measurements: { ...o.measurements },
      unit: unitOf(o), deliveryText: o.deliveryText || '', deliveryDate: o.deliveryDate, advance: o.advance ?? null, total: o.total ?? null,
    });
    ui.accepted.clear(); ui.skipped = new Set(FIELDS.filter((f) => o.measurements[f] == null)); ui.heard = ''; ui.relistenField = null;
    go('summary');
  },
  showPad() { ui.fallback = true; ui.fallbackWhy = ''; render(); const el = document.getElementById('typeIn'); if (el) el.focus(); },
  selField(f) { if (route.name !== 'measure') return; ui.fallback = true; ui.padField = f; ui.padBuf = ''; render(); },
  typeSubmit() {
    const el = document.getElementById('typeIn');
    const text = el ? el.value.trim() : '';
    if (!text) { toast('Pehle kuch likhiye'); return; }
    el.value = '';
    if (route.name === 'relisten') HANDLERS.field(text, [text], { field: relistenField() });
    else { ui.heard = text; applyMeasureText([text]); }
  },
  pad(key) {
    const f = route.name === 'relisten' ? relistenField() : (ui.padField || 'chest');
    if (key === 'next') { const i = FIELDS.indexOf(f); ui.padField = FIELDS[(i + 1) % FIELDS.length]; ui.padBuf = ''; render(); return; }
    if (key === 'clear') { ui.padBuf = ''; delete draft.measurements[f]; render(); return; }
    if (key === 'del') ui.padBuf = ui.padBuf.slice(0, -1);
    else if (key === 'half') ui.padBuf = `${parseInt(ui.padBuf || '0', 10)}.5`;
    else if (ui.padBuf.length < 5) ui.padBuf = ui.padBuf.endsWith('.5') ? key : ui.padBuf + key;
    const v = parseFloat(ui.padBuf);
    if (Number.isNaN(v)) delete draft.measurements[f]; else setM(f, v);
    ui.spokenSig = '';
    render();
  },
  pick(arg) {
    const [f, v] = arg.split('|');
    const val = parseFloat(v);
    setM(f, val);
    for (const fl of checkAll(draft.measurements, draft.unit)) if (fl.field === f) ui.accepted.add(flagKey(fl));
    nextStep();
  },
  accept(key) { ui.accepted.add(key); nextStep(); },
  relisten(field) { ui.relistenField = field || null; go('relisten'); },
  pickRelisten(f) { ui.relistenField = f; ui.padField = f; ui.padBuf = ''; stopAll(); ui.preview = {}; render(); if (!ui.fallback) startListening('field', { field: f }); },
  sayAgain() {
    ui.spokenSig = '';
    if (route.name === 'summary') { stopAll(); ui.speaker = speak([summaryLines(draft)]); } else readBackMeasure();
  },
  save() {
    const d = draft;
    if (!d || !d.name.trim()) { toast('Customer ka naam likhiye'); const el = document.getElementById('sName'); if (el) el.focus(); return; }
    if (!filled(d.measurements).length || missingFields().length) { toast('Pehle saare naap boliye'); go('measure'); return; }
    if (d.editId) {
      const c0 = store.customer(d.customerId);
      if (c0 && d.name.trim() && c0.name !== d.name.trim()) store.updateCustomer(c0.id, { name: d.name.trim() });
      store.updateOrder(d.editId, {
        garment: d.garment || 'Kapda', measurements: { ...d.measurements }, unit: d.unit,
        deliveryDate: d.deliveryDate || store.todayISO(7), deliveryText: d.deliveryText || '', advance: d.advance || 0, total: d.total ?? null,
      });
      ui.lastSaved = d.editId; ui.savedMode = 'edit'; draft = null; go('saved'); return;
    }
    ui.savedMode = 'new';
    let c = d.customerId ? store.customer(d.customerId) : null;
    if (!c) c = matchCustomer(d.name, store.customers());
    if (!c) c = store.addCustomer(d.name, normalisePhone(d.phone));
    else if (d.phone && !normalisePhone(c.phone)) store.updateCustomer(c.id, { phone: normalisePhone(d.phone) });
    const o = store.addOrder({
      customerId: c.id, garment: d.garment || 'Kapda', measurements: { ...d.measurements }, unit: d.unit,
      deliveryDate: d.deliveryDate || store.todayISO(7), deliveryText: d.deliveryText || '',
      advance: d.advance || 0, total: d.total ?? null,
    });
    if (isDemo()) nextDemoOrder();
    ui.lastSaved = o.id;
    draft = null;
    go('saved');
  },
  filter(k) { ui.ordersFilter = k; render(); },
  deleteOrder(oid) {
    const o = store.order(oid);
    if (!o) return;
    if (!window.confirm(`${custName(o.customerId)} ka ${o.garment.toLowerCase()} order hata dein? Yeh wapas nahi aayega.`)) return;
    const cid = o.customerId;
    store.deleteOrder(oid);
    toast('Order hata diya');
    go(store.ordersOf(cid).length ? `history/${cid}` : 'orders');
  },
  reuse(arg) {
    const [cid, oid] = arg.split('|');
    const c = store.customer(cid);
    const o = store.order(oid);
    draft = newDraft({ customerId: cid, name: c ? c.name : '', garment: o ? o.garment : '', measurements: o ? { ...o.measurements } : {}, unit: o ? unitOf(o) : store.settings().unit, from: 'reuse' });
    ui.accepted.clear(); ui.skipped = new Set(); ui.heard = ''; ui.relistenField = null;
    go('measure');
  },
  replay() { const [cid, oid] = route.args; stopAll(); SCREENS.speaking.enter(cid, oid); },
  sendWA(oid) { store.updateOrder(oid, { status: 'ready', readyAt: Date.now() }); ui.sentVia = 'wa'; setTimeout(() => go(`sent/${oid}`), 50); return true; },
  markReady(oid) { store.updateOrder(oid, { status: 'ready', readyAt: Date.now() }); ui.sentVia = 'none'; go(`sent/${oid}`); },
  setting(arg) { const [k, v] = arg.split('|'); store.saveSettings({ [k]: v }); render(); },
  soon(lang) { toast(`${lang} jald aa raha hai — abhi Hindi + English`); },
  saveSettings() { const el = document.getElementById('shop'); store.saveSettings({ shopName: (el && el.value.trim()) || 'Naap Bolo Tailors' }); toast('Save ho gaya'); go('home'); },
  exportData() {
    const blob = new Blob([JSON.stringify(store.state(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `naap-bolo-${store.todayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    toast('Data download ho gaya');
  },
  resetDemo() { store.resetDemo(); toast('Demo dukaan taiyaar — Sunita ji, Rekha ji, Imran bhai'); go('home'); },
  clearAll() { if (window.confirm('Saare customer aur order mita dein? Yeh wapas nahi aayega.')) { store.clearAll(); draft = null; toast('Sab saaf'); go('home'); } },
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || !$app.contains(el)) return;
  const fn = ACTIONS[el.dataset.act];
  if (!fn) return;
  const keepDefault = fn(el.dataset.arg);
  if (!keepDefault) e.preventDefault();
});

document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.bind && draft) {
    const key = el.dataset.bind;
    const raw = el.value;
    if (key.startsWith('m.')) {
      const f = key.slice(2);
      const v = parseFloat(raw);
      if (Number.isNaN(v)) delete draft.measurements[f]; else setM(f, v);
    } else if (key === 'advance' || key === 'total') {
      const v = parseInt(raw.replace(/\D/g, ''), 10);
      draft[key] = Number.isNaN(v) ? null : v;
    } else if (key === 'deliveryText') {
      draft.deliveryText = raw;
      draft.deliveryDate = raw.trim() ? parseIntro(`delivery ${raw}`).deliveryDate : null;
    } else {
      draft[key] = raw;
      if (key === 'name') draft.customerId = null;
    }
  }
  if (el.id === 'oSearch') { ui.ordersQuery = el.value; render(); return; }
  const nextRow = document.getElementById('nextRow');
  if (nextRow && draft) nextRow.hidden = !(draft.name.trim() && draft.garment.trim());
  if (el.dataset.bindc) {
    store.updateCustomer(el.dataset.bindc, { phone: normalisePhone(el.value) });
    const a = $app.querySelector('[data-act="sendWA"]');
    const o = store.order(route.args[0]);
    if (a && o) a.href = waLink(el.value, readyMessage(o));
  }
});

document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.toggle) {
    store.saveSettings({ [el.dataset.toggle]: el.checked });
    if (el.dataset.toggle === 'demo') { setDemo(el.checked); toast(el.checked ? 'Demo mode on — mic ki zaroorat nahi' : 'Demo mode off'); render(); }
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'typeIn') { e.preventDefault(); ACTIONS.typeSubmit(); }
});

/* ---------------- boot ---------------- */
const params = new URLSearchParams(location.search);
if (params.get('demo') === '1') store.saveSettings({ demo: true });
if (params.get('demo') === '0') store.saveSettings({ demo: false });
setDemo(store.settings().demo);
route = parseHash();
render(true);

if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
