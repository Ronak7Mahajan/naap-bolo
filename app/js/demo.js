// Scripted demo mode: plays fixed phrases through the exact same parser + UI path,
// so the video and judging never depend on a working microphone.

const SCRIPTS = [
  {
    intro: 'Naya order, Sunita ji, blouse, delivery parson, advance paanch sau, kul baarah sau',
    measure: 'chhaati chhattis, kamar battis, baaju solah, lambai saadhe chaudah, gala chaudah',
  },
  {
    intro: 'Naya order, Rekha ji, salwar suit, delivery shukravaar, advance chaar sau, kul ek hazaar',
    measure: 'chhaati chaalis kamar chhattis baaju das lambai atthaais',
  },
  {
    intro: 'Imran bhai, kurta pyjama, delivery agle hafte, advance teen sau, kul aath sau',
    measure: 'chhaati bayaalis kamar chaudah baaju pachchis lambai chhattis',
  },
  {
    intro: 'नया ऑर्डर मीना जी लहंगा ब्लाउज़ डिलीवरी कल एडवांस एक हज़ार कुल ढाई हज़ार',
    measure: 'छाती चौंतीस कमर अट्ठाईस बाजू बारह लम्बाई पंद्रह',
  },
];

const FIELD_PHRASES = {
  chest: 'chhaati chaalis', kamar: 'kamar chaalis', baaju: 'baaju solah', lambai: 'lambai chhattis', gala: 'gala chaudah',
};

let enabled = false;
let index = 0;

export function setDemo(on) { enabled = !!on; }
export function isDemo() { return enabled; }
export function nextDemoOrder() { index = (index + 1) % SCRIPTS.length; }
export const demoScript = () => SCRIPTS[index];

function phraseFor(opts) {
  if (opts.kind === 'intro') return SCRIPTS[index].intro;
  if (opts.kind === 'field') return FIELD_PHRASES[opts.field] || 'chaalis';
  if (opts.kind === 'confirm') return 'haan sahi';
  return SCRIPTS[index].measure;
}

/** Same callback contract as speech.listen(): interim words stream in, then a final transcript. */
export function demoListen(opts) {
  const words = phraseFor(opts).split(' ');
  let i = 0;
  let stopped = false;
  const tick = () => {
    if (stopped) return;
    i++;
    opts.onInterim(words.slice(0, i).join(' '));
    if (i < words.length) timer = setTimeout(tick, 230);
    else timer = setTimeout(() => !stopped && opts.onFinal(words.join(' '), [words.join(' ')]), 400);
  };
  let timer = setTimeout(tick, 500);
  return {
    stop() {
      if (stopped) return;
      stopped = true;
      clearTimeout(timer);
      const said = words.slice(0, Math.max(i, 1)).join(' ');
      opts.onFinal(i >= words.length ? words.join(' ') : said, [said]);
    },
  };
}
