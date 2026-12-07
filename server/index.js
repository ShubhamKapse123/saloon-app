import express from 'express';
import rateLimit from 'express-rate-limit';
import Database from 'better-sqlite3';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const {
  PORT = 3000, ADMIN_PASSWORD = 'change-this-password', DB_PATH = './data/saloon.db',
  SALON_NAME = 'Sham Saloon', SALON_PHONE = '7020301074', ADDRESS = '', INSTAGRAM = '', FACEBOOK = '',
  EVO_URL = '', EVO_INSTANCE = '', EVO_KEY = '', CALLMEBOT_KEY = '',
} = process.env;

// ---- Edit services, prices (₹) and hours here ----
const HOURS = { weekday: [10, 21], sunday: [11, 18] }; // open, close (24h)
const SERVICES = [
  { name: 'Full cutting', price: 180, desc: 'Cutting, wash aur styling.' },
  { name: 'Cutting', price: 100, desc: 'Simple, neat haircut.' },
  { name: 'Beard', price: 80, desc: 'Trim, shape aur line-up.' },
  { name: 'Cutting + Beard', price: 160, desc: 'Dono ek saath, paise bachaiye.' },
  { name: 'Hair colour', price: 200, desc: 'Kala ya brown colour.' },
  { name: 'Head massage', price: 80, desc: 'Tel malish, 15 minute.' },
];
const WEDDING = [
  { name: 'Bridal makeup', price: 5000, desc: 'HD makeup, hairstyle aur dupatta setting.' },
  { name: 'Groom makeup + styling', price: 1500, desc: 'Makeup, hair set aur beard styling.' },
  { name: 'Party / Engagement makeup', price: 2500, desc: 'Function ke liye full look.' },
];
// --------------------------------------------------

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.transaction(() => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS bookings(
      id INTEGER PRIMARY KEY, kind TEXT NOT NULL, name TEXT, phone TEXT, service TEXT,
      date TEXT NOT NULL, hour INTEGER, note TEXT, status TEXT NOT NULL DEFAULT 'pending',
      created TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS blocks(date TEXT NOT NULL, hour INTEGER NOT NULL, PRIMARY KEY(date, hour)); -- hour -1 = whole day
  `);
  const cols = db.prepare('PRAGMA table_info(bookings)').all();
  if (!cols.some((c) => c.name === 'status')) {
    db.exec("ALTER TABLE bookings ADD COLUMN status TEXT NOT NULL DEFAULT 'pending'");
  }
  db.exec("UPDATE bookings SET status='confirmed' WHERE status='booked'");
  const idx = db.prepare("SELECT sql FROM sqlite_master WHERE type='index' AND name='uq_slot'").get();
  if (!idx || !idx.sql.includes("'pending'")) {
    db.exec(`
      DROP INDEX IF EXISTS uq_slot;
      CREATE UNIQUE INDEX uq_slot ON bookings(date, hour) WHERE kind='regular' AND status IN ('pending', 'confirmed');
    `);
  }
})();

const PHONE = /^[6-9]\d{9}$/;
const clean = (s, n = 60) => String(s ?? '').trim().slice(0, n);
const lab = (h) => `${h % 12 || 12}:00 ${h >= 12 ? 'PM' : 'AM'}`;
const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d)
  && !Number.isNaN(Date.parse(d + 'T00:00:00Z'))
  && new Date(d + 'T00:00:00Z').toISOString().slice(0, 10) === d;
function nowIST() {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false }).formatToParts(new Date());
  const g = (t) => p.find((x) => x.type === t).value;
  return { date: `${g('year')}-${g('month')}-${g('day')}`, hour: +g('hour') % 24 };
}
const daysFromNow = (d) => Math.round((Date.parse(d + 'T00:00:00Z') - Date.parse(nowIST().date + 'T00:00:00Z')) / 864e5);
const inRollingWindow = (d) => { const diff = daysFromNow(d); return diff >= 0 && diff <= 6; };
const hoursFor = (d) => (new Date(d + 'T00:00:00Z').getUTCDay() === 0 ? HOURS.sunday : HOURS.weekday);

function isDayClosed(date) {
  return Boolean(db.prepare('SELECT 1 FROM blocks WHERE date=? AND hour=-1').get(date));
}

function slotsFor(date) {
  if (!isDate(date) || !inRollingWindow(date)) return [];
  const [open, close] = hoursFor(date);
  const now = nowIST();
  const blocked = new Set(db.prepare('SELECT hour FROM blocks WHERE date=?').all(date).map((r) => r.hour));
  const taken = new Set(db.prepare("SELECT hour FROM bookings WHERE date=? AND kind='regular' AND status IN ('pending','confirmed')").all(date).map((r) => r.hour));
  const out = [];
  for (let h = open; h < close; h++) {
    const past = date < now.date || (date === now.date && h <= now.hour);
    out.push({ hour: h, available: !past && !blocked.has(-1) && !blocked.has(h) && !taken.has(h) });
  }
  return out;
}

const hasEvo = Boolean(EVO_URL && EVO_INSTANCE && EVO_KEY);
const hasCallMeBot = Boolean(CALLMEBOT_KEY);
async function wa(number, text) {
  if (number === SALON_PHONE && hasCallMeBot) {
    try {
      const ownerPhone = '91' + String(SALON_PHONE).replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
      const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(ownerPhone)}&text=${encodeURIComponent(text)}&apikey=${encodeURIComponent(CALLMEBOT_KEY)}`;
      const r = await fetch(url);
      if (!r.ok) console.error('CallMeBot send failed', r.status, await r.text());
    } catch (e) { console.error('CallMeBot error', e.message); }
  }
  if (!hasEvo) return;
  try {
    const r = await fetch(`${EVO_URL.replace(/\/$/, '')}/message/sendText/${EVO_INSTANCE}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', apikey: EVO_KEY },
      body: JSON.stringify({ number: '91' + number, text }),
    });
    if (!r.ok) console.error('WhatsApp send failed', r.status, await r.text());
  } catch (e) { console.error('WhatsApp error', e.message); }
}

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '10kb' }));
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 200, standardHeaders: true, legacyHeaders: false });
app.use('/api', limiter);

app.get('/api/config', (_req, res) => res.json({
  name: SALON_NAME, phone: SALON_PHONE, address: ADDRESS, instagram: INSTAGRAM, facebook: FACEBOOK,
  services: SERVICES, wedding: WEDDING, notify: hasEvo,
}));

app.get('/api/slots', (req, res) => {
  const date = String(req.query.date || '');
  if (!isDate(date)) return res.status(400).json({ error: 'Sahi date chuniye.' });
  if (!inRollingWindow(date)) return res.status(400).json({ error: 'Booking sirf aaj se agle 6 dino (7 din) ke liye hi khuli hai.' });
  res.json({ slots: slotsFor(date), dayClosed: isDayClosed(date) });
});

const insertRegularBooking = db.transaction((name, phone, service, date, hour) => {
  const slot = slotsFor(date).find((s) => s.hour === hour);
  if (!slot || !slot.available) return { conflict: 'Ye slot ab available nahi hai. Dusra slot chuniye.' };
  const id = db.prepare("INSERT INTO bookings(kind,name,phone,service,date,hour,status) VALUES('regular',?,?,?,?,?,'pending')")
    .run(name, phone, service, date, hour).lastInsertRowid;
  return { id };
});

app.post('/api/bookings', (req, res) => {
  const { name, phone, service, date, hour } = req.body || {};
  const svc = SERVICES.find((s) => s.name === service);
  if (!clean(name) || !PHONE.test(phone) || !svc || !isDate(date) || !Number.isInteger(hour))
    return res.status(400).json({ error: 'Details sahi nahi hain.' });
  if (!inRollingWindow(date))
    return res.status(400).json({ error: 'Booking sirf aaj se agle 6 dino (7 din) ke liye hi ho sakti hai.' });
  try {
    const result = insertRegularBooking(clean(name), phone, svc.name, date, hour);
    if (result.conflict) return res.status(409).json({ error: result.conflict });
    const info = `Service: ${svc.name} (₹${svc.price})\nDate: ${date}\nTime: ${lab(hour)} - ${lab(hour + 1)}`;
    wa(SALON_PHONE, `*Naya booking (Pending) – ${SALON_NAME}*\nNaam: ${clean(name)}\nMobile: +91 ${phone}\n${info}`);
    res.json({ ok: true, id: result.id, status: 'pending' });
  } catch (e) {
    if (String(e.code).startsWith('SQLITE_CONSTRAINT')) return res.status(409).json({ error: 'Ye slot abhi kisi ne book kar liya. Dusra slot chuniye.' });
    throw e;
  }
});

app.post('/api/wedding', (req, res) => {
  const { name, phone, pkg, date, place } = req.body || {};
  const p = WEDDING.find((s) => s.name === pkg);
  if (!clean(name) || !PHONE.test(phone) || !p || !isDate(date) || daysFromNow(date) < 1 || daysFromNow(date) > 730 || !clean(place, 120))
    return res.status(400).json({ error: 'Details sahi nahi hain.' });
  const id = db.prepare("INSERT INTO bookings(kind,name,phone,service,date,note,status) VALUES('wedding',?,?,?,?,?,'pending')")
    .run(clean(name), phone, p.name, date, clean(place, 120)).lastInsertRowid;
  const info = `Package: ${p.name} (₹${p.price} se)\nDate: ${date}\nJagah: ${clean(place, 120)}`;
  wa(SALON_PHONE, `*Shaadi makeup advance booking – ${SALON_NAME}*\nNaam: ${clean(name)}\nMobile: +91 ${phone}\n${info}`);
  res.json({ ok: true, id, status: 'pending' });
});

// ---- Admin & Personal Update ----
function daySlotsAdmin(date) {
  if (!isDate(date)) return [];
  const [open, close] = hoursFor(date);
  const now = nowIST();
  const blocked = new Set(db.prepare('SELECT hour FROM blocks WHERE date=?').all(date).map((r) => r.hour));
  const booked = new Map(
    db.prepare("SELECT id, name, phone, service, hour, status FROM bookings WHERE date=? AND kind='regular' AND status IN ('pending','confirmed')")
      .all(date)
      .map((r) => [r.hour, r])
  );
  const dayBlocked = blocked.has(-1);
  const out = [];
  for (let h = open; h < close; h++) {
    const past = date < now.date || (date === now.date && h <= now.hour);
    const booking = booked.get(h) || null;
    const isBlocked = dayBlocked || blocked.has(h);
    out.push({
      hour: h,
      past,
      blocked: blocked.has(h),
      dayBlocked,
      booking,
      available: !past && !isBlocked && !booking,
    });
  }
  return out;
}

const adminLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 200 });
const adminHandlers = express.Router();
adminHandlers.get('/bookings', (req, res) => {
  const today = nowIST().date;
  const date = isDate(String(req.query.date || '')) ? String(req.query.date) : today;
  res.json({
    bookings: db.prepare("SELECT * FROM bookings WHERE date>=? AND status IN ('pending','confirmed') ORDER BY date, hour").all(today),
    blocks: db.prepare('SELECT * FROM blocks WHERE date>=? ORDER BY date, hour').all(today),
    daySlots: daySlotsAdmin(date),
    date,
  });
});
adminHandlers.post('/block', (req, res) => {
  const { date, hour } = req.body || {};
  if (!isDate(date) || !Number.isInteger(hour)) return res.status(400).json({ error: 'Invalid' });
  db.prepare('INSERT OR IGNORE INTO blocks(date,hour) VALUES(?,?)').run(date, hour);
  res.json({ ok: true });
});
adminHandlers.post('/unblock', (req, res) => {
  const { date, hour } = req.body || {};
  if (!isDate(date) || !Number.isInteger(hour)) return res.status(400).json({ error: 'Invalid' });
  db.prepare('DELETE FROM blocks WHERE date=? AND hour=?').run(date, hour);
  res.json({ ok: true });
});
adminHandlers.post('/bookings/:id/confirm', (req, res) => {
  const b = db.prepare("SELECT * FROM bookings WHERE id=? AND status IN ('pending','confirmed')").get(req.params.id);
  if (!b) return res.status(404).json({ error: 'Booking nahi mili' });
  if (b.status === 'pending') {
    db.prepare("UPDATE bookings SET status='confirmed' WHERE id=?").run(b.id);
    const timeStr = b.hour != null ? `\nTime: ${lab(b.hour)} - ${lab(b.hour + 1)}` : '';
    wa(b.phone, `*Booking confirm – ${SALON_NAME}*\nNamaste ${b.name}!\nAapki booking confirm hai.\nService: ${b.service}\nDate: ${b.date}${timeStr}\n${ADDRESS}`);
  }
  res.json({ ok: true, status: 'confirmed' });
});
adminHandlers.post('/bookings/:id/cancel', (req, res) => {
  const b = db.prepare("SELECT * FROM bookings WHERE id=? AND status IN ('pending','confirmed')").get(req.params.id);
  if (!b) return res.status(404).json({ error: 'Booking nahi mili' });
  db.prepare("UPDATE bookings SET status='cancelled' WHERE id=?").run(b.id);
  wa(b.phone, `*Booking cancel – ${SALON_NAME}*\n${b.service}, ${b.date}${b.hour != null ? ' ' + lab(b.hour) : ''}\nNayi booking ke liye call karein: ${SALON_PHONE}`);
  res.json({ ok: true, status: 'cancelled' });
});

app.use('/api/admin', adminLimiter, (req, res, next) =>
  req.get('x-admin-key') === ADMIN_PASSWORD ? next() : res.status(401).json({ error: 'Galat password' }), adminHandlers);

// ---- Frontend ----
const dist = path.join(__dirname, '../client/dist');
app.use(express.static(dist));
app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
app.use((err, _req, res, _next) => { console.error(err); res.status(500).json({ error: 'Server error' }); });

if (ADMIN_PASSWORD === 'change-this-password') console.warn('WARNING: set ADMIN_PASSWORD in your environment!');
if (!hasEvo && !hasCallMeBot) console.log('WhatsApp auto-API not configured; client-side wa.me links active.');
app.listen(PORT, () => console.log(`${SALON_NAME} running on :${PORT}`));
