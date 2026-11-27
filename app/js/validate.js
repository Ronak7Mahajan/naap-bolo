// Range checks + confirm rules for measurements.
// All ranges are defined in inches and scaled when the shop works in cm.

export const FIELDS = ['chest', 'kamar', 'baaju', 'lambai', 'gala'];
export const POSITIONAL = ['chest', 'kamar', 'baaju', 'lambai'];
export const LABELS = { chest: 'Chest', kamar: 'Kamar', baaju: 'Baaju', lambai: 'Lambai', gala: 'Gala' };
export const LABELS_HI = { chest: 'छाती', kamar: 'कमर', baaju: 'बाजू', lambai: 'लंबाई', gala: 'गला' };

const CM = 2.54;
const RANGES_IN = { chest: [28, 60], kamar: [24, 60], baaju: [5, 30], lambai: [8, 60], gala: [10, 22] };
// "typical" value per field, used to decide if a confusable alternative fits better
const CENTER_IN = { chest: 38, kamar: 34, baaju: 18, lambai: 38, gala: 15 };

// Pairs that sound alike in Hindi: chaudah/chalis, solah/saath, satrah/sattar, atharah/assi
export const CONFUSABLE = { 14: 40, 40: 14, 16: 60, 60: 16, 17: 70, 70: 17, 18: 80, 80: 18 };

const scale = (unit) => (unit === 'cm' ? CM : 1);

export function range(field, unit = 'inch') {
  const [lo, hi] = RANGES_IN[field];
  const k = scale(unit);
  return [Math.round(lo * k), Math.round(hi * k)];
}

export function inRange(field, v, unit = 'inch') {
  const [lo, hi] = range(field, unit);
  return typeof v === 'number' && v >= lo && v <= hi;
}

export function confusableAlt(v) {
  if (typeof v !== 'number') return null;
  const whole = Math.floor(v);
  const frac = v - whole;
  return CONFUSABLE[whole] !== undefined ? CONFUSABLE[whole] + frac : null;
}

/** Returns a flag object for one field, or null if the value looks fine. */
export function checkField(field, v, unit = 'inch') {
  if (v == null || Number.isNaN(v)) return null;
  const alt = confusableAlt(v);
  const altOk = alt != null && inRange(field, alt, unit);
  if (!inRange(field, v, unit)) {
    return { field, type: 'ASK', reason: 'range', value: v, alt: altOk ? alt : null };
  }
  // lambai depends on the garment (blouse 14″, kurta 40″) so both readings are normal there
  if (altOk && field !== 'lambai') {
    const c = CENTER_IN[field] * scale(unit);
    const margin = 4 * scale(unit);
    if (Math.abs(alt - c) < Math.abs(v - c) - margin) {
      return { field, type: 'ASK', reason: 'confusable', value: v, alt };
    }
  }
  return null;
}

/** All flags for a measurement set (range, confusable, kamar vs chest). */
export function checkAll(m, unit = 'inch') {
  const flags = [];
  for (const f of FIELDS) {
    const flag = checkField(f, m[f], unit);
    if (flag) flags.push(flag);
  }
  if (m.chest != null && m.kamar != null && m.kamar > m.chest + 10 * scale(unit)) {
    flags.push({ field: 'kamar', type: 'CONFIRM', reason: 'kamarChest', value: m.kamar, alt: null });
  }
  return flags;
}

export const flagKey = (f) => `${f.field}:${f.value}:${f.reason}`;

export function filled(m) {
  return FIELDS.filter((f) => m && m[f] != null);
}
