// Narzędzia: kwoty (zawsze całkowite grosze), daty (zawsze 'RRRR-MM-DD' w czasie lokalnym), teksty.
export const p2 = n => String(n).padStart(2, '0');
export const ds = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
export const dt = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const isDate = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && ds(dt(s)) === s;
export const addD = (s, n) => { const d = dt(s); d.setDate(d.getDate() + n); return ds(d); };
export const diff = (a, b) => Math.round((dt(b) - dt(a)) / 864e5);
let fixedToday = null;
export const setToday = s => { fixedToday = s; };            // tylko dla testów
export const today = () => fixedToday || ds(new Date());
export const mdate = (y, m, d) => { const b = new Date(y, m, 1, 12), n = new Date(y, m + 1, 0, 12).getDate(); return ds(new Date(b.getFullYear(), b.getMonth(), Math.min(d, n), 12)); };
export const addM = (s, n, day) => { const d = dt(s); return mdate(d.getFullYear(), d.getMonth() + n, day || d.getDate()); };
export const monthS = s => s.slice(0, 8) + '01';
export const monthE = s => { const d = dt(s); return mdate(d.getFullYear(), d.getMonth(), 31); };
export const weekS = s => addD(s, -((dt(s).getDay() + 6) % 7));
export const wday = s => (dt(s).getDay() + 6) % 7;
export const WD = ['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd'];
export const WDL = ['w poniedziałki', 'we wtorki', 'w środy', 'w czwartki', 'w piątki', 'w soboty', 'w niedziele'];
export const sum = (a, f = x => x) => a.reduce((x, y) => x + f(y), 0);
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
export const pl = (n, a, b, c) => n === 1 ? a : (n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c);
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/* kwoty */
export const view = { hide: false, round: false };           // ukrywanie kwot i zaokrąglanie w prezentacji
export const raw = (g, k) => new Intl.NumberFormat('pl-PL', { useGrouping: 'always', minimumFractionDigits: k ? 0 : (g % 100 ? 2 : 0), maximumFractionDigits: k ? 0 : 2 }).format((k ? Math.round(g / 100) : g / 100) || 0).replace(/\s/g, '\u00a0').replace('-', '−');
export const zl = (g, k) => view.hide ? '•••\u00a0zł' : raw(g, k || view.round) + '\u00a0zł';
export const num = (g, k) => view.hide ? '•••' : raw(g, k || view.round);
export const sgn = (g, k) => (g > 0 ? '+' : '') + zl(g, k);
export const pct = x => view.hide ? '••%' : Math.round(x * 100) + '%';
export const parseAmt = s => { const t = String(s ?? '').replace(/[\s\u00a0]|zł|pln/gi, '').replace(',', '.'); if (!/^-?\d*\.?\d+$|^-?\d+\.$/.test(t)) return 0; const v = Math.round(parseFloat(t) * 100); return Number.isSafeInteger(v) && Math.abs(v) < 1e12 ? v : 0; };
export const inp = g => g ? String(g / 100).replace('.', ',') : '';
/* podział kwoty bez gubienia groszy */
export const share = (g, p) => Math.round(g * p / 100);
export const alloc = (total, parts) => { const s = sum(parts); if (!s) return parts.map(() => 0); let left = total; return parts.map((p, i) => { const v = i === parts.length - 1 ? left : Math.round(total * p / s); left -= v; return v; }); };

/* daty w tekście */
const F = (o) => { const f = new Intl.DateTimeFormat('pl-PL', o); return s => f.format(dt(s)); };
export const dShort = F({ day: 'numeric', month: 'short' }), dLong = F({ day: 'numeric', month: 'long' }), dFull = F({ day: 'numeric', month: 'long', year: 'numeric' }), dWeek = F({ weekday: 'long', day: 'numeric', month: 'long' }), dMon = F({ month: 'short' }), dMonY = F({ month: 'long', year: 'numeric' });
export const cap = s => s.replace(/^./, c => c.toUpperCase());
export const dRel = s => { const n = diff(today(), s); return n === 0 ? 'dziś' : n === 1 ? 'jutro' : n === -1 ? 'wczoraj' : dt(s).getFullYear() === dt(today()).getFullYear() ? dLong(s) : dFull(s); };
export const days = n => n + '\u00a0' + pl(n, 'dzień', 'dni', 'dni');
export const plain = s => String(s ?? '').toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
export const mean = a => a.length ? sum(a) / a.length : 0;
export const median = a => { if (!a.length) return 0; const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
export const sd = a => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(sum(a, x => (x - m) ** 2) / (a.length - 1)); };
