import { useEffect, useState } from 'react';
import './App.css';

const api = async (url, opt = {}) => {
  const r = await fetch(url, { ...opt, headers: { 'Content-Type': 'application/json', ...(opt.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Kuch galat hua');
  return j;
};
const pad = (n) => String(n).padStart(2, '0');
const todayIST = () => {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const g = (t) => p.find((x) => x.type === t).value;
  return `${g('year')}-${g('month')}-${g('day')}`;
};
const addDays = (d, n) => {
  const x = new Date(d + 'T00:00:00Z');
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};
const waPhone = (p) => {
  const d = String(p || '').replace(/\D/g, '');
  return d.length === 10 ? '91' + d : d;
};
const lab = (h) => `${h % 12 || 12}:00 ${h >= 12 ? 'PM' : 'AM'}`;
const rs = (n) => '₹' + n.toLocaleString('en-IN');
const nice = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/* ---------- icons ---------- */
const IC = {
  scissors: "<circle cx='14' cy='38' r='6'/><circle cx='34' cy='38' r='6'/><path d='M18 33 L38 6M30 33 L10 6'/>",
  comb: "<rect x='4' y='8' width='40' height='12' rx='3'/><path d='M9 20V36M16 20V34M23 20V36M30 20V34M37 20V36'/>",
  beard: "<path d='M6 14 C14 8 21 12 24 17 C27 12 34 8 42 14 C42 28 34 42 24 42 C14 42 6 28 6 14Z'/><path d='M17 28 C21 31 27 31 31 28'/>",
  razor: "<path d='M6 26 L30 10 L36 18 L12 34Z'/><path d='M30 10 L40 4 L44 10 L36 18'/>",
  drop: "<path d='M24 5 C24 5 9 22 9 31 A15 15 0 0 0 39 31 C39 22 24 5 24 5Z'/><path d='M18 32 A6 6 0 0 0 24 38'/>",
  leaf: "<path d='M8 40 C6 20 20 8 42 8 C42 30 30 42 8 40Z'/><path d='M8 40 L30 18'/>",
  crown: "<path d='M6 34 L9 14 L18 24 L24 8 L30 24 L39 14 L42 34Z'/><path d='M6 40 H42'/>",
  bow: "<path d='M5 14 L21 24 L5 34Z'/><path d='M43 14 L27 24 L43 34Z'/><rect x='20' y='19' width='8' height='10' rx='2'/>",
  spark: "<path d='M24 4 L28 20 L44 24 L28 28 L24 44 L20 28 L4 24 L20 20Z'/>",
};
const IMAP = { 'Full cutting': 'scissors', Cutting: 'comb', Beard: 'beard', 'Cutting + Beard': 'razor', 'Hair colour': 'drop', 'Head massage': 'leaf', 'Bridal makeup': 'crown', 'Groom makeup + styling': 'bow', 'Party / Engagement makeup': 'spark' };
const Tile = ({ name }) => (
  <svg viewBox="0 0 160 110" role="img" aria-label={name} className="tile">
    <circle cx="80" cy="55" r="42" fill="rgba(255,255,255,.06)" stroke="#c9a24a" strokeOpacity=".45" />
    <g transform="translate(51.2 26.2) scale(1.2)" fill="none" stroke="#c9a24a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"
      dangerouslySetInnerHTML={{ __html: IC[IMAP[name] || 'spark'] }} />
  </svg>
);
const Hero = () => (
  <svg viewBox="0 0 320 220" role="img" aria-label="Salon" className="herosvg">
    <circle cx="160" cy="110" r="100" fill="rgba(255,255,255,.06)" stroke="#c9a24a" strokeOpacity=".45" />
    {['scissors', 'comb', 'razor'].map((k, i) => (
      <g key={k} transform={`translate(${22 + i * 95} 67) scale(1.8)`} fill="none" stroke="#c9a24a" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: IC[k] }} />
    ))}
  </svg>
);
const Card = ({ s, suffix = '' }) => (
  <div className="card">
    <div className="art"><Tile name={s.name} /></div>
    <div className="t"><h3>{s.name}</h3><p>{s.desc}</p><p className="price">{rs(s.price)}{suffix}</p></div>
  </div>
);

/* ---------- booking ---------- */
function Booking({ cfg }) {
  const minDate = todayIST();
  const maxDate = addDays(minDate, 6);
  const initialForm = (date = minDate) => ({ name: '', phone: '', service: cfg.services[0].name, date, hour: null });
  const [f, setF] = useState(() => initialForm(minDate));
  const [slots, setSlots] = useState([]);
  const [dayClosed, setDayClosed] = useState(false);
  const [todayClosed, setTodayClosed] = useState(false);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const load = async (d) => {
    try {
      const r = await api('/api/slots?date=' + d);
      setSlots(r.slots);
      setDayClosed(Boolean(r.dayClosed));
      if (d === minDate) setTodayClosed(Boolean(r.dayClosed));
      else {
        api('/api/slots?date=' + minDate).then((t) => setTodayClosed(Boolean(t.dayClosed))).catch(() => {});
      }
      return r.slots;
    } catch (e) {
      setSlots([]);
      setDayClosed(false);
      setMsg(e.message);
      return [];
    }
  };

  const pickDefaultDate = async () => {
    let firstSlots = [];
    let firstClosed = false;
    for (let i = 0; i < 7; i++) {
      const d = addDays(minDate, i);
      try {
        const r = await api('/api/slots?date=' + d);
        if (i === 0) {
          firstSlots = r.slots;
          firstClosed = Boolean(r.dayClosed);
          setTodayClosed(firstClosed);
          if (firstClosed) {
            setF((prev) => ({ ...prev, date: d, hour: null }));
            setSlots(r.slots);
            setDayClosed(true);
            return;
          }
        }
        if (r.slots.some((s) => s.available)) {
          setF((prev) => ({ ...prev, date: d, hour: null }));
          setSlots(r.slots);
          setDayClosed(Boolean(r.dayClosed));
          return;
        }
      } catch {
        // try next date in window
      }
    }
    setF((prev) => ({ ...prev, date: minDate, hour: null }));
    setSlots(firstSlots);
    setDayClosed(firstClosed);
  };

  useEffect(() => { pickDefaultDate(); }, []);
  useEffect(() => {
    const refresh = () => { if (!done && f.date) load(f.date); };
    const onVis = () => { if (document.visibilityState === 'visible') refresh(); };
    addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', onVis);
    const t = setInterval(refresh, 15000);
    return () => {
      removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', onVis);
      clearInterval(t);
    };
  }, [f.date, Boolean(done)]);

  const onDateChange = (e) => {
    const d = e.target.value;
    setF((prev) => ({ ...prev, date: d, hour: null }));
    setMsg('');
    if (d) load(d);
    else setSlots([]);
  };

  const svc = cfg.services.find((s) => s.name === f.service) || cfg.services[0];
  const text = (d) =>
    `*Naya booking – ${cfg.name}*\nNaam: ${d.name}\nMobile: +91 ${d.phone}\nService: ${d.service} (${rs(d.price)})\nDate: ${nice(d.date)}\nTime: ${lab(d.hour)} - ${lab(d.hour + 1)}`;

  const submit = async () => {
    if (!f.name.trim()) return setMsg('Kripya apna naam likhein.');
    if (!/^[6-9]\d{9}$/.test(f.phone)) return setMsg('Kripya 10 digit ka sahi mobile number likhein.');
    if (f.hour == null) return setMsg('Kripya time slot chuniye.');
    setBusy(true); setMsg('');
    const booked = { ...f, name: f.name.trim(), price: svc.price };
    try {
      await api('/api/bookings', { method: 'POST', body: JSON.stringify(booked) });
      const waLink = `https://wa.me/${waPhone(cfg.phone)}?text=${encodeURIComponent(text(booked))}`;
      setDone({ ...booked, waLink });
      setF(initialForm(minDate));
      await pickDefaultDate();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      window.location.href = waLink;
    } catch (e) {
      setMsg(e.message);
      setF((x) => ({ ...x, hour: null }));
      await load(f.date);
    }
    setBusy(false);
  };

  if (done) return (
    <div className="panel ok">
      <h3>Booking ho gayi ✅</h3>
      <p><b>{done.name}</b> · +91 {done.phone}<br />{done.service} ({rs(done.price)}) · {nice(done.date)}<br />{lab(done.hour)} – {lab(done.hour + 1)}</p>
      <p>Booking pending hai — salon se confirmation milega. Turant WhatsApp bhejne ke liye neeche wala button dabaiye.</p>
      <a className="btn wa" target="_blank" rel="noopener" href={done.waLink}>Salon ko WhatsApp karein</a>
      <button className="btn alt" onClick={() => { setDone(null); setMsg(''); pickDefaultDate(); }}>Nayi booking</button>
    </div>
  );
  return (
    <div className="panel">
      <label htmlFor="n">Aapka naam</label>
      <input id="n" value={f.name} onChange={set('name')} placeholder="Poora naam" autoComplete="name" />
      <label htmlFor="p">WhatsApp number</label>
      <input id="p" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })} inputMode="numeric" placeholder="10 digit mobile number" autoComplete="tel-national" />
      <label htmlFor="s">Service</label>
      <select id="s" value={f.service} onChange={set('service')}>{cfg.services.map((s) => <option key={s.name} value={s.name}>{s.name} – {rs(s.price)}</option>)}</select>
      {todayClosed && f.date !== minDate && (
        <p className="msg" role="status">Aaj poora din band hai — agli khuli date ke slots dikhaye gaye hain.</p>
      )}
      <label htmlFor="d">Date</label>
      <input id="d" type="date" min={minDate} max={maxDate} value={f.date} onChange={onDateChange} />
      <label>Time (1 ghanta)</label>
      <div className="slots">
        {slots.map((s) => (
          <button key={s.hour} type="button" className="slot" disabled={!s.available} aria-pressed={f.hour === s.hour} onClick={() => setF({ ...f, hour: s.hour })}>
            {lab(s.hour)} – {lab(s.hour + 1)}
          </button>
        ))}
        {dayClosed && <p className="msg full">{f.date === minDate ? 'Aaj poora din band hai' : 'Is din salon band hai'} (All day closed). Kripya dusri date chuniye.</p>}
        {!dayClosed && slots.length > 0 && !slots.some((s) => s.available) && <p className="muted full">Is din ke slot full hain, dusri date chuniye</p>}
      </div>
      <p className="msg" role="alert">{msg}</p>
      <button className="btn wa" disabled={busy || dayClosed} onClick={submit}>{busy ? 'Ruko…' : dayClosed ? 'All day closed' : `Book karein – ${rs(svc.price)}`}</button>
    </div>
  );
}

function Wedding({ cfg }) {
  const today = todayIST();
  const tm = addDays(today, 1);
  const maxWed = addDays(today, 730);
  const initialWed = () => ({ name: '', phone: '', pkg: cfg.wedding[0].name, date: tm, place: '' });
  const [f, setF] = useState(initialWed);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const pkgObj = cfg.wedding.find((s) => s.name === f.pkg) || cfg.wedding[0];
  const wedText = (d) =>
    `*Shaadi makeup advance booking – ${cfg.name}*\nNaam: ${d.name}\nMobile: +91 ${d.phone}\nPackage: ${d.pkg} (${rs(d.price)} se)\nDate: ${nice(d.date)}\nJagah: ${d.place}`;

  const submit = async () => {
    if (!f.name.trim()) return setMsg('Kripya apna naam likhein.');
    if (!/^[6-9]\d{9}$/.test(f.phone)) return setMsg('Kripya 10 digit ka sahi mobile number likhein.');
    if (!f.place.trim()) return setMsg('Kripya jagah likhein.');
    setBusy(true); setMsg('');
    const booked = { ...f, name: f.name.trim(), place: f.place.trim(), price: pkgObj.price };
    try {
      await api('/api/wedding', { method: 'POST', body: JSON.stringify(booked) });
      const waLink = `https://wa.me/${waPhone(cfg.phone)}?text=${encodeURIComponent(wedText(booked))}`;
      setDone({ ...booked, waLink });
      setF(initialWed());
      window.scrollTo({ top: 0, behavior: 'smooth' });
      window.location.href = waLink;
    } catch (e) { setMsg(e.message); }
    setBusy(false);
  };

  if (done) return (
    <div className="panel ok wed">
      <h3>Advance booking mil gayi ✅</h3>
      <p><b>{done.name}</b> · +91 {done.phone}<br />{done.pkg} ({rs(done.price)} se) · {nice(done.date)}<br />Jagah: {done.place}</p>
      <p>Hum jald aapse sampark karenge. Turant WhatsApp bhejne ke liye neeche wala button dabaiye.</p>
      <a className="btn wa" target="_blank" rel="noopener" href={done.waLink}>Salon ko WhatsApp karein</a>
      <button className="btn alt" onClick={() => { setDone(null); setMsg(''); }}>Nayi booking</button>
    </div>
  );
  return (
    <div className="panel wed">
      <h3 style={{ margin: 0 }}>Advance booking</h3>
      <label htmlFor="wn">Aapka naam</label><input id="wn" value={f.name} onChange={set('name')} />
      <label htmlFor="wp">Mobile number</label><input id="wp" value={f.phone} inputMode="numeric" onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })} />
      <label htmlFor="wk">Package</label>
      <select id="wk" value={f.pkg} onChange={set('pkg')}>{cfg.wedding.map((s) => <option key={s.name} value={s.name}>{s.name} – {rs(s.price)} se</option>)}</select>
      <label htmlFor="wd">Shaadi ya event ki date</label><input id="wd" type="date" min={tm} max={maxWed} value={f.date} onChange={set('date')} />
      <label htmlFor="wl">Jagah (hall ya ghar)</label><input id="wl" value={f.place} onChange={set('place')} />
      <p className="msg" role="alert">{msg}</p>
      <button className="btn wa" disabled={busy} onClick={submit}>{busy ? 'Ruko…' : 'Advance booking bhejein'}</button>
    </div>
  );
}

/* ---------- admin (#/admin) & personal (/personal-update) ---------- */
function Admin({ cfg, requireLogin = true, apiBase = '/api/admin', title = 'Admin' }) {
  const [key, setKey] = useState(sessionStorage.getItem('ak') || '');
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [b, setB] = useState({ date: todayIST(), hour: '-1' });
  const H = requireLogin ? { 'x-admin-key': key } : {};
  const load = (dateArg = b.date) =>
    api(`${apiBase}/bookings?date=${encodeURIComponent(dateArg)}`, { headers: H })
      .then((d) => { setData(d); setErr(''); if (requireLogin) sessionStorage.setItem('ak', key); })
      .catch((e) => { setData(null); setErr(e.message); });
  useEffect(() => { if (!requireLogin || key) load(b.date); }, [requireLogin, apiBase, b.date]);
  useEffect(() => {
    if (!data) return;
    const t = setInterval(() => load(b.date), 30000);
    return () => clearInterval(t);
  }, [Boolean(data), key, b.date, apiBase]);
  const act = (url, body) => api(`${apiBase}${url}`, { method: 'POST', headers: H, body: JSON.stringify(body || {}) }).then(() => load(b.date)).catch((e) => setErr(e.message));
  const hrs = Array.from({ length: 12 }, (_, i) => i + 10);
  const custWaText = (x) =>
    `Aapki booking confirm hai ✅\n${cfg?.name || 'Salon'}\nService: ${x.service}\nDate: ${nice(x.date)}${x.hour != null ? `\nTime: ${lab(x.hour)} - ${lab(x.hour + 1)}` : ''}${x.note ? `\nJagah: ${x.note}` : ''}`;

  return (
    <div className="wrap admin">
      <h2 style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span>{title}</span>
        <a className="btn alt sm" href="/">Booking Page</a>
      </h2>
      {requireLogin && !data ? (
        <div className="panel">
          <label htmlFor="k">Password</label>
          <input id="k" type="password" value={key} onChange={(e) => setKey(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load(b.date)} />
          <p className="msg">{err}</p>
          <button className="btn wa" onClick={() => load(b.date)}>Login</button>
        </div>
      ) : !data ? (
        <p className="muted">Loading…</p>
      ) : (
        <>
          <div className="panel">
            <h3 style={{ margin: 0 }}>Date ke hisab se slot control ({nice(b.date)})</h3>
            <label htmlFor="ad">Date chuniye</label>
            <input id="ad" type="date" value={b.date} onChange={(e) => setB({ ...b, date: e.target.value })} />
            <div style={{ marginTop: 12 }}>
              {(data.daySlots || []).map((s) => (
                <div className="row" key={s.hour}>
                  <span>
                    <b>{lab(s.hour)} – {lab(s.hour + 1)}</b>
                    {s.booking ? (
                      <>
                        <span className={`badge ${s.booking.status}`}>{s.booking.status === 'confirmed' ? 'Confirmed' : 'Pending'}</span>
                        <br />{s.booking.name} · {s.booking.phone} · {s.booking.service}
                      </>
                    ) : s.dayBlocked ? (
                      <span className="badge pending">Poora din band</span>
                    ) : s.blocked ? (
                      <span className="badge pending">Blocked</span>
                    ) : s.past ? (
                      <span className="muted"> (Time nikal gaya)</span>
                    ) : (
                      <span className="badge confirmed">Available</span>
                    )}
                  </span>
                  <span className="acts">
                    {s.booking ? (
                      <>
                        {s.booking.status === 'pending' && <button className="btn sm" onClick={() => act(`/bookings/${s.booking.id}/confirm`)}>Confirm</button>}
                        <button className="btn alt sm" onClick={() => confirm('Is slot ko free/available karein?') && act(`/bookings/${s.booking.id}/cancel`)}>Make Available</button>
                      </>
                    ) : s.dayBlocked ? null : s.blocked ? (
                      <button className="btn sm" onClick={() => act('/unblock', { date: b.date, hour: s.hour })}>Make Available</button>
                    ) : !s.past ? (
                      <button className="btn alt sm" onClick={() => act('/block', { date: b.date, hour: s.hour })}>Disable</button>
                    ) : null}
                  </span>
                </div>
              ))}
            </div>
            <p className="msg">{err}</p>
            <div className="acts">
              <button className="btn sm" onClick={() => act('/block', { date: b.date, hour: -1 })}>Poora din band karein</button>
              <button className="btn alt sm" onClick={() => act('/unblock', { date: b.date, hour: -1 })}>Poora din kholein</button>
            </div>
          </div>
          <h3>Band slots</h3>
          {data.blocks.length === 0 && <p className="muted">Koi nahi.</p>}
          {data.blocks.map((x) => (
            <div className="row" key={x.date + x.hour}><span>{nice(x.date)} · {x.hour === -1 ? 'Poora din' : lab(x.hour)}</span>
              <button className="btn alt sm" onClick={() => act('/unblock', x)}>Kholein</button></div>
          ))}
          <h3 style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>Aane wali bookings ({data.bookings.length})</span>
            <button className="btn alt sm" onClick={() => load(b.date)}>Refresh</button>
          </h3>
          {data.bookings.length === 0 && <p className="muted">Koi booking nahi.</p>}
          {data.bookings.map((x) => (
            <div className="row" key={x.id}>
              <span>
                <b>{x.name}</b> · {x.phone}
                <span className={`badge ${x.status}`}>{x.status === 'confirmed' ? 'Confirmed' : 'Pending'}</span>
                <br />{x.service} · {nice(x.date)}{x.hour != null ? ' · ' + lab(x.hour) : ''}{x.note ? ' · ' + x.note : ''}{x.kind === 'wedding' ? ' · 💍' : ''}
              </span>
              <span className="acts">
                {x.status === 'pending' && <button className="btn sm" onClick={() => act(`/bookings/${x.id}/confirm`)}>Confirm</button>}
                <a className="btn alt sm" href={`https://wa.me/${waPhone(x.phone)}?text=${encodeURIComponent(custWaText(x))}`} target="_blank" rel="noopener">WhatsApp</a>
                <button className="btn alt sm" onClick={() => confirm('Cancel karein?') && act(`/bookings/${x.id}/cancel`)}>Cancel</button>
              </span>
            </div>
          ))}
        </>
      )}
    </div>
  );
}

/* ---------- app ---------- */
export default function App() {
  const [cfg, setCfg] = useState(null);
  useEffect(() => { api('/api/config').then(setCfg); }, []);
  const path = location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/personal-update') {
    return <Admin cfg={cfg} requireLogin={true} apiBase="/api/admin" title="Owner Portal" />;
  }
  if (!cfg) return <div className="wrap"><p className="muted" style={{ padding: 40 }}>Loading…</p></div>;
  const tel = cfg.phone;
  return (
    <div className="wrap">
      <header>
        <div className="brand">
          <svg width="38" height="38" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="#12302f" /><g stroke="#b8903a" strokeWidth="2.4" fill="none" strokeLinecap="round"><circle cx="13" cy="27" r="4" /><circle cx="27" cy="27" r="4" /><path d="M15.5 23.5 L26 10M24.5 23.5 L14 10" /></g></svg>
          {cfg.name}
        </div>
        <a className="btn" href="#book">Book now</a>
      </header>

      <div className="hero">
        <div>
          <p className="hi">नमस्ते! स्वागत है</p>
          <h1>Sharp cutting. Clean beard. Sirf {rs(Math.min(...cfg.services.map((s) => s.price)))} se shuru.</h1>
          <p className="d">Service aur time chuniye, booking turant confirm. Line mein khade hone ki zaroorat nahi.</p>
          <div className="cta"><a className="btn" href="#book">Abhi book karein</a><a className="btn alt auto" href={`tel:+91${tel}`}>Call karein</a></div>
        </div>
        <div className="hero-art"><Hero /></div>
      </div>

      <div className="strip"><div><b>Saaf aur swachh</b><span>Hygiene ka poora dhyan</span></div><div><b>Tay rate</b><span>Sab rate ₹ mein</span></div><div><b>Shaadi makeup</b><span>Advance booking available</span></div></div>

      <section><h2>Services aur rates</h2><p className="sub">Sabhi rates rupees (₹) mein.</p>
        <div className="grid">{cfg.services.map((s) => <Card key={s.name} s={s} />)}</div></section>

      <section id="book"><h2>Appointment book karein</h2><p className="sub">Har slot 1 ghante ka hai. Full slot apne aap band dikhte hain.</p>
        <Booking cfg={cfg} /></section>

      <section><h2>Shaadi aur special makeup</h2><p className="sub">Tareekh pehle se book karein. Rate shuruaati hain, final rate look dekhkar tay hoga.</p>
        <div className="grid">{cfg.wedding.map((s) => <Card key={s.name} s={s} suffix=" se shuru" />)}</div>
        <Wedding cfg={cfg} /></section>

      <section><h2>Humse milein</h2>
        <div className="contact">
          {cfg.address && <a target="_blank" rel="noopener" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cfg.name + ' ' + cfg.address)}`}>📍 <span>{cfg.address}</span></a>}
          <a href={`tel:+91${tel}`}>📞 <span>+91 {tel}<small>Call karein</small></span></a>
          <a target="_blank" rel="noopener" href={`https://wa.me/91${tel}`}>💬 <span>WhatsApp<small>Seedha message</small></span></a>
          {cfg.instagram && <a target="_blank" rel="noopener" href={`https://instagram.com/${cfg.instagram}`}>📷 <span>Instagram<small>@{cfg.instagram}</small></span></a>}
          {cfg.facebook && <a target="_blank" rel="noopener" href={`https://facebook.com/${cfg.facebook}`}>👍 <span>Facebook<small>{cfg.facebook}</small></span></a>}
        </div></section>

      <footer>© {cfg.name} · Sabhi rates ₹ mein hain</footer>
    </div>
  );
}
