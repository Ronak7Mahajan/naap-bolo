// wa.me link builder — no WhatsApp API or key needed.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Keeps the last 10 digits of an Indian mobile number. */
export function normalisePhone(phone) {
  const d = String(phone || '').replace(/\D/g, '');
  return d.length >= 10 ? d.slice(-10) : '';
}

export function rupees(n) {
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

function dayLabel(isoDate) {
  if (!isoDate) return 'aaj';
  const [y, m, d] = isoDate.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}${y ? '' : ''}`;
}

export function buildMessage({ shopName, customerName, garment, readyDate, balance }) {
  const g = String(garment || 'kapda').toLowerCase();
  const lines = [`Namaste ${customerName}, aapka ${g} taiyaar hai (${dayLabel(readyDate)}).`];
  if (balance > 0) lines.push(`Baaki ${rupees(balance)} dukaan pe de dijiye.`);
  else if (balance === 0) lines.push('Poora paisa mil gaya hai, aakar le jaiye.');
  lines.push('Shaam 8 baje tak khule hain.');
  lines.push(`— ${shopName || 'Naap Bolo'}`);
  return lines.join('\n');
}

export function waLink(phone, text) {
  const p = normalisePhone(phone);
  const q = `text=${encodeURIComponent(text)}`;
  return p ? `https://wa.me/91${p}?${q}` : `https://wa.me/?${q}`;
}
