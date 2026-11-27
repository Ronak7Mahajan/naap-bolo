// Speech recognition + read-back wrapper. Feature-detects everything and never dead-ends:
// callers always get either onFinal(text) or onError(reason) so the UI can show the typing fallback.

import { isDemo, demoListen } from './demo.js';

const SR = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
const HARD_ERRORS = ['not-allowed', 'service-not-allowed', 'network', 'audio-capture', 'language-not-supported'];
const WATCHDOG_MS = 6000;

export const canRecognise = () => !!SR;

/**
 * listen({ kind, onInterim, onFinal, onSoftFail, onError })
 * - hi-IN first; if hi-IN gives an error / empty result twice, retries once with en-IN.
 * - 6s watchdog: Android Chrome can start/stop without firing any events.
 * Returns { stop() }.
 */
export function listen(opts) {
  const { onInterim = () => {}, onFinal = () => {}, onSoftFail = () => {}, onError = () => {} } = opts;
  if (isDemo()) return demoListen(opts);
  if (!SR) { setTimeout(() => onError('unsupported'), 0); return { stop() {} }; }

  let lang = 'hi-IN';
  let misses = 0;
  let triedEnglish = false;
  let finished = false;
  let userStopped = false;
  let rec = null;
  let dog = null;

  const clearDog = () => { clearTimeout(dog); dog = null; };
  const finish = (fn) => { if (finished) return; finished = true; clearDog(); fn(); };

  function startOnce() {
    let finalText = '';
    let alts = [];
    let ended = false;
    rec = new SR();
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 3;

    const armDog = () => {
      clearDog();
      dog = setTimeout(() => {
        // nothing heard for 6s: show the typing fallback, then retry quietly
        onSoftFail('timeout');
        try { rec.abort(); } catch (e) { /* ignore */ }
        setTimeout(() => { if (!ended) handleEnd(); }, 700);
      }, WATCHDOG_MS);
    };

    const handleEnd = () => {
      if (ended) return;
      ended = true;
      clearDog();
      if (finished) return;
      const text = finalText.trim();
      if (text) { finish(() => onFinal(text, alts.length ? alts : [text])); return; }
      if (userStopped) { finish(() => onError('no-speech')); return; }
      retry();
    };

    rec.onresult = (e) => {
      armDog();
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) {
          finalText += ` ${r[0].transcript}`;
          alts = Array.from(r).map((a) => a.transcript);
        } else interim += r[0].transcript;
      }
      onInterim(`${finalText} ${interim}`.trim());
    };
    rec.onerror = (e) => {
      if (HARD_ERRORS.includes(e.error) && !(e.error === 'language-not-supported' && !triedEnglish)) {
        ended = true;
        finish(() => onError(e.error));
      }
      // other errors (no-speech, aborted) fall through to onend → retry
    };
    rec.onend = handleEnd;
    try {
      rec.start();
      armDog();
    } catch (err) {
      finish(() => onError('start-failed'));
    }
  }

  function retry() {
    misses++;
    if (misses === 1) { onSoftFail('empty'); startOnce(); return; }
    if (!triedEnglish) { triedEnglish = true; lang = 'en-IN'; startOnce(); return; }
    finish(() => onError('no-result'));
  }

  startOnce();
  return {
    stop() {
      userStopped = true;
      try { rec && rec.stop(); } catch (e) { /* ignore */ }
      // some Android builds never fire onend after stop()
      setTimeout(() => { if (!finished) finish(() => onError('no-speech')); }, 1500);
    },
  };
}

/* ---------- read-back (speechSynthesis) ---------- */
const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
let voices = [];
function loadVoices() { try { voices = synth ? synth.getVoices() : []; } catch (e) { voices = []; } }
if (synth) { loadVoices(); synth.onvoiceschanged = loadVoices; }

/** 'hi' | 'en' | 'none' — what read-back will sound like on this device. */
export function voiceMode() {
  if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return 'none';
  if (!voices.length) loadVoices();
  if (!voices.length) return 'hi'; // some Androids list no voices but still speak with lang set
  if (voices.some((v) => /^hi/i.test(v.lang))) return 'hi';
  if (voices.some((v) => /^en/i.test(v.lang))) return 'en';
  return 'none';
}

function pickVoice(mode) {
  if (mode === 'hi') return voices.find((v) => /^hi[-_]IN/i.test(v.lang)) || voices.find((v) => /^hi/i.test(v.lang)) || null;
  return voices.find((v) => /^en[-_]IN/i.test(v.lang)) || voices.find((v) => /^en/i.test(v.lang)) || null;
}

/**
 * speak(lines, { onLine, onEnd }) — lines: [{ hi, roman }].
 * Speaks one utterance per line (long utterances get cut off on Chrome).
 * With no voice it still steps through the lines on a timer so the UI highlight works.
 */
export function speak(lines, { onLine = () => {}, onEnd = () => {} } = {}) {
  const mode = voiceMode();
  let cancelled = false;
  let timer = null;
  let i = -1;
  const next = () => {
    clearTimeout(timer);
    if (cancelled) return;
    i++;
    if (i >= lines.length) { onEnd(); return; }
    onLine(i);
    const line = lines[i];
    const text = mode === 'hi' ? (line.hi || line.roman) : line.roman;
    const guess = 1200 + text.length * 95;
    if (mode === 'none') { timer = setTimeout(next, guess); return; }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = mode === 'hi' ? 'hi-IN' : 'en-IN';
    const v = pickVoice(mode);
    if (v) u.voice = v;
    u.rate = 0.92;
    u.onend = next;
    u.onerror = next;
    timer = setTimeout(next, guess + 2500); // safety: onend sometimes never fires
    synth.speak(u);
  };
  if (synth) synth.cancel();
  setTimeout(next, 60);
  return {
    mode,
    cancel() { cancelled = true; clearTimeout(timer); if (synth) synth.cancel(); },
  };
}

export function stopSpeaking() { if (synth) synth.cancel(); }
