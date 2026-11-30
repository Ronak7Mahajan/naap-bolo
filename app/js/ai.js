// Optional AI understanding. Calls the server-side function /api/understand (the key never reaches the browser).
// Returns null whenever AI is not available (Docker without key, offline, demo mode, slow) so the
// built-in parser keeps working on its own.
import { isDemo } from './demo.js';
import { FIELDS } from './validate.js';

let disabled = false;

export async function understand(text, step, extra = {}) {
  if (disabled || isDemo() || !text || !navigator.onLine) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch('/api/understand', {
      method: 'POST', signal: ctrl.signal,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text, step, ...extra }),
    });
    if (res.status === 404 || res.status === 405 || res.status === 501) { disabled = true; return null; } // no AI here
    if (!res.ok) return null;
    const data = await res.json();
    return clean(data);
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const num = (v) => {
  const n = typeof v === 'number' ? v : parseFloat(v);
  return Number.isFinite(n) && n > 0 && n < 500 ? Math.round(n * 100) / 100 : null;
};
const str = (v) => (typeof v === 'string' && v.trim() && v.trim().toLowerCase() !== 'null' ? v.trim().slice(0, 60) : '');

/** Keep only well-formed values. */
function clean(d) {
  if (!d || typeof d !== 'object') return null;
  const m = {};
  for (const f of FIELDS) { const v = num(d.measurements && d.measurements[f]); if (v != null) m[f] = v; }
  const amount = (v) => { const n = typeof v === 'number' ? v : parseFloat(v); return Number.isFinite(n) && n >= 0 && n < 1e6 ? Math.round(n) : null; };
  return {
    name: str(d.name), garment: str(d.garment), deliveryText: str(d.deliveryText),
    advance: amount(d.advance), total: amount(d.total), measurements: m,
    phone: (String(d.phone || '').replace(/\D/g, '').match(/[6-9]\d{9}$/) || [''])[0],
    command: ['confirm', 'reject', 'repeat'].includes(d.command) ? d.command : null,
  };
}
