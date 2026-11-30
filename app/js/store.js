// localStorage data layer. Falls back to memory if storage is blocked (private mode, iframes).

const KEY = 'naapbolo.v1';
const DEFAULT_SETTINGS = {
  shopName: 'Naap Bolo Tailors', language: 'hi-en', unit: 'inch', readBack: true, askOnOdd: true, autoWhatsApp: true, demo: false,
};

let memory = null;

const uid = (p) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function todayISO(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function blank() {
  return { customers: [], orders: [], settings: { ...DEFAULT_SETTINGS } };
}

function read() {
  if (memory) return memory;
  try {
    const raw = localStorage.getItem(KEY);
    const data = raw ? JSON.parse(raw) : blank();
    data.settings = { ...DEFAULT_SETTINGS, ...data.settings };
    memory = data;
  } catch (e) {
    memory = blank();
  }
  return memory;
}

function write() {
  try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch (e) { /* memory only */ }
}

export const state = () => read();
export const customers = () => read().customers;
export const orders = () => read().orders;
export const settings = () => read().settings;
export const customer = (id) => read().customers.find((c) => c.id === id) || null;
export const order = (id) => read().orders.find((o) => o.id === id) || null;
export const balance = (o) => (o && o.total != null ? Math.max(0, (o.total || 0) - (o.advance || 0)) : null);

export function ordersOf(customerId) {
  return read().orders.filter((o) => o.customerId === customerId).sort((a, b) => b.createdAt - a.createdAt);
}

export function saveSettings(patch) {
  Object.assign(read().settings, patch);
  write();
}

export function addCustomer(name, phone = '') {
  const c = { id: uid('c'), name: name.trim(), phone };
  read().customers.push(c);
  write();
  return c;
}

export function updateCustomer(id, patch) {
  const c = customer(id);
  if (c) { Object.assign(c, patch); write(); }
  return c;
}

export function addOrder(o) {
  const full = {
    id: uid('o'), status: 'silai', createdAt: Date.now(), advance: 0, total: null, deliveryText: '', ...o,
  };
  read().orders.push(full);
  write();
  return full;
}

export function deleteOrder(id) {
  const st = read();
  st.orders = st.orders.filter((o) => o.id !== id);
  write();
}

export function updateOrder(id, patch) {
  const o = order(id);
  if (o) { Object.assign(o, patch); write(); }
  return o;
}

export function clearAll() {
  const keepSettings = { ...read().settings };
  memory = blank();
  memory.settings = keepSettings;
  write();
}

/** Sample shop: Sunita ji, Rekha ji, Imran bhai with 1–2 orders each, dated around today. */
export function resetDemo() {
  const s = read().settings;
  memory = blank();
  memory.settings = { ...s };
  const day = 86400000;
  const now = Date.now();
  const sunita = { id: 'c-sunita', name: 'Sunita ji', phone: '9876543210', since: 2023 };
  const rekha = { id: 'c-rekha', name: 'Rekha ji', phone: '9812345678', since: 2024 };
  const imran = { id: 'c-imran', name: 'Imran bhai', phone: '9898989898', since: 2022 };
  memory.customers = [sunita, rekha, imran];
  memory.orders = [
    {
      id: 'o-s1', customerId: sunita.id, garment: 'Blouse', unit: 'inch', status: 'ready',
      measurements: { chest: 36, kamar: 32, baaju: 16, lambai: 14.5, gala: 14 },
      deliveryDate: todayISO(-40), deliveryText: 'Navratri se pehle', advance: 500, total: 900, createdAt: now - 48 * day,
    },
    {
      id: 'o-s2', customerId: sunita.id, garment: 'Blouse', unit: 'inch', status: 'silai',
      measurements: { chest: 36, kamar: 31, baaju: 16, lambai: 14.5, gala: 14 },
      deliveryDate: todayISO(0), deliveryText: 'aaj 5 baje', note: 'fitting ke baad', advance: 500, total: 1200, createdAt: now - 3 * day,
    },
    {
      id: 'o-r1', customerId: rekha.id, garment: 'Salwar suit', unit: 'inch', status: 'silai',
      measurements: { chest: 38, kamar: 34, baaju: 18, lambai: 42, gala: 15 },
      deliveryDate: todayISO(0), deliveryText: 'aaj 6 baje', note: '2 piece', advance: 400, total: 1000, createdAt: now - 4 * day,
    },
    {
      id: 'o-i1', customerId: imran.id, garment: 'Kurta pyjama', unit: 'inch', status: 'silai',
      measurements: { chest: 42, kamar: 38, baaju: 25, lambai: 40, gala: 16 },
      deliveryDate: todayISO(1), deliveryText: 'kal 7 baje', note: 'alteration', advance: 200, total: 600, createdAt: now - 2 * day,
    },
    {
      id: 'o-i0', customerId: imran.id, garment: 'Kurta', unit: 'inch', status: 'ready',
      measurements: { chest: 42, kamar: 37, baaju: 25, lambai: 40, gala: 16 },
      deliveryDate: todayISO(-20), deliveryText: 'Eid se pehle', advance: 300, total: 700, createdAt: now - 30 * day,
    },
  ];
  write();
}
