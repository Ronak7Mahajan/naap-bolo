// Run: node tests/parser.test.mjs
import {
  parse, parseNumberText, parseIntro, parseAmount, parseDelivery, parseCommand, matchCustomer,
  sayRoman, normalise, _collisions, extractPhone,
} from '../app/js/parser.js';
import { checkAll } from '../app/js/validate.js';
import { buildMessage, waLink, normalisePhone } from '../app/js/whatsapp.js';

const rows = [];
function check(name, fn) {
  let ok = false;
  let note = '';
  try {
    const r = fn();
    ok = r === true;
    if (!ok) note = typeof r === 'string' ? r : JSON.stringify(r);
  } catch (e) {
    note = `threw: ${e.message}`;
  }
  rows.push({ ok, name, note });
}

const eq = (r, exp) => {
  for (const [k, v] of Object.entries(exp)) {
    if (r[k] !== v) return `${k}=${r[k]} expected ${v}`;
  }
  return true;
};
const ask = (r, field) => r.flags.some((f) => f.type === 'ASK' && f.field === field);
const P = (text, exp, extra) => check(`"${text}"`, () => {
  const r = parse(text);
  const e = eq(r, exp);
  if (e !== true) return e;
  return extra ? extra(r) : true;
});

const customers = [
  { id: 'c1', name: 'Sunita ji' }, { id: 'c2', name: 'Rekha ji' }, { id: 'c3', name: 'Imran bhai' },
];

// ---- required cases from the brief ----
P('chhaati chaalis kamar chhattis', { chest: 40, kamar: 36 });
P('chest saadhe chaalis', { chest: 40.5 });
P('baaju dedh', { baaju: 1.5 }, (r) => ask(r, 'baaju') || 'no ASK flag');
P('kamar chaudah', { kamar: 14 }, (r) => r.flags.some((f) => f.field === 'kamar' && f.alt === 40) || 'no alt 40');
P('chhaati chalis nahi chaalis', { chest: 40 });
P('40 36 10 28', { chest: 40, kamar: 36, baaju: 10, lambai: 28 });
P('छाती चालीस कमर छत्तीस', { chest: 40, kamar: 36 });
P('chest forty kamar thirty six', { chest: 40, kamar: 36 });
P('chhaati chaalis nahi bayaalis', { chest: 42 });
check('"paune do" → 1.75', () => parseNumberText('paune do') === 1.75 || parseNumberText('paune do'));

// ---- extra cases ----
P('chhaati chaalis kamar chhattis baaju das lambai atthaais', { chest: 40, kamar: 36, baaju: 10, lambai: 28 });
P('Chest 36, kamar 32, baaju 16, lambai 14.5', { chest: 36, kamar: 32, baaju: 16, lambai: 14.5 });
P('chest chhattees kamar battees', { chest: 36, kamar: 32 });
P('seena bayalis', { chest: 42 });
P('waist thirty two sleeve sixteen', { kamar: 32, baaju: 16 });
P('lambai saadhe chaudah', { lambai: 14.5 });
P('kamar sava battis', { kamar: 32.25 });
P('kamar paune chhattis', { kamar: 35.75 });
P('chest 38 point 5', { chest: 38.5 });
P('chest thirty eight and a half', { chest: 38.5 });
P('chest 40½', { chest: 40.5 });
P('gala chaudah', { gala: 14 }, (r) => !ask(r, 'gala') || 'gala 14 should be fine');
P('baaju solah', { baaju: 16 }, (r) => r.flags.length === 0 || 'should not ask');
P('kamar solah', { kamar: 16 }, (r) => r.flags.some((f) => f.alt === 60) || 'expected alt 60');
P('chest atharah', { chest: 18 }, (r) => r.flags.some((f) => f.alt === 80) === false || 'alt 80 out of range');
P('chest sattar', { chest: 70 }, (r) => ask(r, 'chest') || 'expected range ask');
P('छाती छत्तीस कमर बत्तीस बाजू सोलह लंबाई साढ़े चौदह', { chest: 36, kamar: 32, baaju: 16, lambai: 14.5 });
P('छाती ४० कमर ३६', { chest: 40, kamar: 36 });
P('छाती चौंतीस कमर अट्ठाईस बाजू बारह लम्बाई पंद्रह', { chest: 34, kamar: 28, baaju: 12, lambai: 15 });
P('chhati chalis kamar chattis sorry chauntis', { chest: 40, kamar: 34 });
P('chest 40 matlab 41', { chest: 41 });
P('aasteen pachchis', { baaju: 25 });
P('length chhattis gala solah', { lambai: 36, gala: 16 });
P('chhaati chaalis 36 10', { chest: 40, kamar: 36, baaju: 10 });
P('kuch bhi nahi', { chest: null, kamar: null });
P('', { chest: null });
P('chest 30 kamar 45', { chest: 30, kamar: 45 }, (r) => r.flags.some((f) => f.reason === 'kamarChest') || 'kamar>chest+10 not flagged');
P('chest chaliis kamar chhatis', { chest: 40, kamar: 36 });
P('chhaati chaaleess', { chest: 40 });
check('confidence in 0..1', () => { const r = parse('chest 40 kamar 36'); return (r.confidence > 0.9 && r.confidence <= 1) || r.confidence; });
check('cm unit: chest 100 is fine', () => parse('chest 100', { unit: 'cm' }).flags.length === 0);
check('existing fields skipped by positional', () => eq(parse('28', { existing: { chest: 40, kamar: 36, baaju: 10 } }), { lambai: 28 }));
check('no number-word collisions', () => _collisions.length === 0 || _collisions.join('; '));
check('normalise strips punctuation', () => normalise('Chest: 40, kamar-36!') === 'chest 40 kamar 36' || normalise('Chest: 40, kamar-36!'));

// ---- numbers ----
check('"dhai" → 2.5', () => parseNumberText('dhai') === 2.5);
check('"sava das" → 10.25', () => parseNumberText('sava das') === 10.25);
check('"ninyanve" → 99', () => parseNumberText('ninyanve') === 99);
check('"pachpan" → 55', () => parseNumberText('pachpan') === 55);
check('"sattar" vs "satrah"', () => parseNumberText('sattar') === 70 && parseNumberText('satrah') === 17);
check('"saath" vs "saat"', () => parseNumberText('saath') === 60 && parseNumberText('saat') === 7);
check('sayRoman 14.5', () => sayRoman(14.5) === 'saadhe chaudah' || sayRoman(14.5));
check('sayRoman 1.5', () => sayRoman(1.5) === 'dedh');

// ---- amounts / intro / commands ----
check('amount "paanch sau" → 500', () => parseAmount('paanch sau') === 500);
check('amount "do hazaar paanch sau" → 2500', () => parseAmount('do hazaar paanch sau') === 2500);
check('amount "dedh hazaar" → 1500', () => parseAmount('dedh hazaar') === 1500);
check('amount "₹1,200" → 1200', () => parseAmount('₹1,200') === 1200);
check('intro: Sunita ji blouse', () => {
  const r = parseIntro('Naya order, Sunita ji, blouse, delivery parson, advance paanch sau', customers, new Date(2026, 10, 27));
  return eq(r, { name: 'Sunita ji', customerId: 'c1', garment: 'Blouse', advance: 500, deliveryDate: '2026-11-29' });
});
check('intro: fuzzy "imraan bhai kurta pajama"', () => eq(parseIntro('imraan bhai kurta pajama', customers), { customerId: 'c3', garment: 'Kurta pyjama' }));
check('intro: new customer Devanagari', () => {
  const r = parseIntro('नया ऑर्डर मीना जी लहंगा ब्लाउज़ एडवांस एक हज़ार', customers);
  return eq(r, { customerId: null, garment: 'Lehenga blouse', advance: 1000 }) === true && /^Meena/i.test(r.name) ? true : JSON.stringify(r);
});
check('intro: kul baarah sau', () => eq(parseIntro('Rekha ji suit kul baarah sau advance chaar sau', customers), { total: 1200, advance: 400 }));
check('delivery: "shukravaar"', () => parseDelivery('shukravaar', new Date(2026, 10, 27)) === '2026-12-04');
check('delivery: "teen din"', () => parseDelivery('teen din mein', new Date(2026, 10, 27)) === '2026-11-30');
check('match: "rekha" → Rekha ji', () => matchCustomer('rekha', customers)?.id === 'c2');
check('match: "Pooja" → none', () => matchCustomer('Pooja', customers) === null);
check('command: haan sahi', () => parseCommand('haan sahi') === 'confirm');
check('command: dobara bolo', () => parseCommand('dobara bolo') === 'repeat');
check('command: numbers are not confirm', () => parseCommand('haan chest chalis') === null);
check('flags: kamar 14 alone', () => checkAll({ kamar: 14 })[0]?.alt === 40);

// ---- new: height, phone by voice ----
P('chest bayalis height chhattis', { chest: 42, lambai: 36 });
check('phone: "number 98765 43210"', () => extractPhone('Imran bhai sherwani number 98765 43210').phone === '9876543210');
check('phone: "+91-98123-45678"', () => extractPhone('+91-98123-45678').phone === '9812345678');
check('phone: no number → empty', () => extractPhone('chest chaalis').phone === '');
check('intro with phone keeps name + garment', () => {
  const r = parseIntro('naya order Imran bhai sherwani number 98765 43210 advance do hazaar', customers);
  return eq(r, { customerId: 'c3', garment: 'Sherwani', phone: '9876543210', advance: 2000 });
});

// ---- whatsapp ----
check('phone normalise', () => normalisePhone('+91 98765-43210') === '9876543210' && normalisePhone('098765 43210') === '9876543210');
check('wa.me link', () => {
  const l = waLink('9876543210', 'Baaki ₹700');
  return l === 'https://wa.me/919876543210?text=Baaki%20%E2%82%B9700' || l;
});
check('message has balance + shop', () => {
  const m = buildMessage({ shopName: 'Ronak Tailors', customerName: 'Sunita ji', garment: 'Blouse', readyDate: '2026-11-27', balance: 700 });
  return (m.includes('₹700') && m.includes('Ronak Tailors') && m.includes('Sunita ji') && m.includes('blouse')) || m;
});

// ---- report ----
const w = Math.max(...rows.map((r) => r.name.length));
for (const r of rows) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name.padEnd(w)}  ${r.note}`);
const failed = rows.filter((r) => !r.ok).length;
console.log(`\n${rows.length - failed}/${rows.length} passed`);
process.exit(failed ? 1 : 0);
