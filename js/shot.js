// Zrzuty ekranu z aplikacji banku: z rozpoznanych słów i ich położenia składa listę transakcji. Działa lokalnie, w telefonie.
import { plain, today, addD, ds, wday, isDate } from './core.js'; import { date, amount, like, pdfRows } from './stmt.js';

const MON = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paz', 'lis', 'gru'], WD = ['poniedzialek', 'wtorek', 'sroda', 'czwartek', 'piatek', 'sobota', 'niedziela'], WS = '(?:pon|wt|sr|czw|czwart|pt|piat|sob|niedz|nd|poniedzialek|wtorek|sroda|czwartek|piatek|sobota|niedziela)';
/* data w tekście: „Dziś”, „27 grudnia”, „sob., 27.12”, „2026-12-27”; rest to tekst bez daty */
export function when(s) {
  const p = plain(s).replace(/\s+/g, ' '), T = today(); let m, d = '', rest = p; const cut = x => { rest = (p.slice(0, x.index) + ' ' + p.slice(x.index + x[0].length)); };
  if ((m = p.match(/\b(20\d\d[-./]\d\d[-./]\d\d|\d{1,2}[-./]\d{1,2}[-./]20\d\d)\b/)) && (d = date(m[1]))) cut(m);
  else if ((m = p.match(/\b(\d{1,2})\.? (sty|lut|mar|kwi|maj|cze|lip|sie|wrz|paz|lis|gru)[a-z]*\.?(?: (20\d\d))?\b/))) { d = year(+m[1], MON.indexOf(m[2]) + 1, m[3]); if (d) cut(m); }
  else if ((m = p.match(/(?:^|[^\d.,])(\d{1,2})\.(\d{2})(?![\d.,]|\s?(?:pln|zl))/)) && +m[2] <= 12 && (d = year(+m[1], +m[2]))) cut(m);
  else if ((m = p.match(/\b(przedwczoraj|wczoraj|dzisiaj|dzis)\b/))) { d = addD(T, { przedwczoraj: -2, wczoraj: -1 }[m[1]] || 0); cut(m); }
  else if ((m = p.match(new RegExp('^(' + WD.join('|') + ')$')))) { d = addD(T, -(((wday(T) - WD.indexOf(m[1]) + 7) % 7) || 7)); cut(m); }
  if (!d) return null; rest = rest.replace(new RegExp('\\b' + WS + '\\b\\.?', 'g'), ' ').replace(/\b(dzis|dzisiaj|wczoraj)\b/g, ' ').replace(/\b\d{1,2}:\d\d(:\d\d)?\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim(); return { d, only: rest.length < 3 };
}
const year = (d, m, y) => { const f = Y => `${Y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, Y = +(y || today().slice(0, 4)); let r = f(Y); if (!y && r > today()) r = f(Y - 1); return isDate(r) ? r : ''; };
const NUM = /([-+−–—~]\s?)?(\d{1,3}(?:[ .\u00a0]\d{3})+|\d+)(?:\s?[,.]\s?(\d{2}))?\s?(pln|zł|zl|zt|z1|eur|usd|gbp|chf|czk|€|\$)?$/i;
const NOPE = /(saldo|dostepne srodki|srodki|limit|razem|suma|lacznie|wydatki|wplywy|przychody|bilans|w tym miesiacu|do splaty|blokad[ay] srodkow)/;

/* L: wiersze { y, h, K: [{ x, e, s, green }] } od góry do dołu */
export function shotRows(L) {
  const tab = pdfRows(L.map(l => l.K)); if (tab.ok && tab.rows.length > 1) return { ...tab, photo: true };   // zdjęcie wyciągu z kolumną salda
  const I = []; let skip = 0;
  L.forEach((l, i) => {
    const full = l.K.map(k => k.s).join(' '), last = l.K.at(-1), t = when(full); let m = last && last.s.match(NUM), a = null;
    if (m && (m[3] || /pln|z[łlt1]/i.test(m[4] || '')) && !(t && date(last.s))) { const v = +(m[2].replace(/\D/g, '') + (m[3] || '00')), left = [...l.K.slice(0, -1).map(k => k.s), last.s.slice(0, m.index)].join(' ').trim(); a = { v, sg: m[1] ? (/\+/.test(m[1]) ? 1 : -1) : last.green ? 1 : 0, cur: /eur|usd|gbp|chf|czk|€|\$/i.test(m[4] || ''), soft: !m[3], left }; if (when(last.s) && !m[4] && !m[1]) a = null; }
    const w = a ? when(a.left) : t; I.push({ i, y: l.y, h: l.h, x: l.K[0]?.x || 0, txt: a ? a.left : full, a, d: w?.d || '', only: a ? !!w?.only : !!w?.only });
  });
  const H = [...I.map(x => x.h)].sort((a, b) => a - b)[I.length >> 1] || 20;
  /* suma dnia obok daty to nagłówek, a nie transakcja */
  const heads = I.filter(x => x.a && x.only), plainA = I.filter(x => x.a && !x.only && !x.d && !NOPE.test(plain(x.txt))); if (heads.length && plainA.length >= heads.length) heads.forEach(x => { x.a = null; });
  const A = I.filter(x => x.a && !NOPE.test(plain(x.txt)) && x.a.v > 0), D = I.filter(x => !x.a && x.d && x.only); if (!A.length) return { rows: [], skip: 0, photo: true };
  /* data nad grupą czy pod każdą pozycją: rozstrzyga odległość i liczba dat */
  const near = D.map(d => { const p = A.filter(a => a.y < d.y).at(-1), n = A.find(a => a.y > d.y); return !p ? 0 : !n ? (d.y - p.y < 3.2 * H ? 1 : 0) : (d.y - p.y) < .7 * (n.y - d.y) && d.y - p.y < 3.2 * H ? 1 : 0; }), below = near.filter(Boolean).length > D.length / 2 && D.length >= A.length * .6;
  const R = []; let cur = '';
  A.forEach((a, k) => {
    const up = A[k - 1], dn = A[k + 1], hd = D.filter(d => d.y < a.y && (!up || d.y > up.y)).at(-1), top = Math.max(up ? (up.y + a.y) / 2 : -1e9, !below && hd ? hd.y : -1e9, a.y - 2.6 * H), nh = D.find(d => d.y > a.y && (!dn || d.y < dn.y)), bot = Math.min(dn ? (dn.y + a.y) / 2 : 1e9, !below && nh ? nh.y : 1e9, a.y + 3.2 * H);
    const side = I.filter(x => !x.a && x.y > top && x.y < bot && !(x.d && x.only) && !NOPE.test(plain(x.txt)) && /\p{L}{3}/u.test(x.txt)), has = /\p{L}{2}/u.test(a.txt) && !(a.d && a.only), Z = [...side, ...(has ? [a] : [])].sort((x, y) => x.y - y.y);
    const name = Z[0]?.txt || '', rest = Z.slice(1).map(x => clean(x.txt)).join(' ');
    if (!below && hd) cur = hd.d; const inl = a.d || (below ? (D.find(d => d.y > a.y && d.y < bot + H) || D.filter(d => d.y > top && d.y < a.y).at(-1))?.d : '') || side.map(x => x.d).find(Boolean) || '';
    if (a.a.cur) { skip++; return; } R.push({ date: inl || (below ? '' : cur), v: a.a.v, sg: a.a.sg, soft: a.a.soft, desc: (clean(name) + ' ' + rest).trim(), name: clean(name) });
  });
  const minus = R.some(r => r.sg < 0), plus = R.some(r => r.sg > 0), dec = R.filter(r => !r.soft).length > R.length / 2, first = R.find(r => r.date)?.date || '';
  return { photo: true, skip, close: null, ok: false, rows: R.map(r => { const p = plain(r.desc), inc = /przychodz|wplyw|uznanie|wynagrodzen|zwrot|odsetki|pensja/.test(p); let s = r.sg, g = false; if (!s) { s = inc || (minus && !plus) ? 1 : -1; g = !inc; }
    return { date: r.date || first || today(), nd: !r.date, amt: s * r.v, bal: null, desc: r.desc, name: r.name, g: g || (r.soft && dec) }; }) };
}
/* bez śladów po ikonach i logotypach */
const clean = s => { let w = String(s || '').split(' ').filter(Boolean); while (w.length > 1 && !/\p{L}{3}|\d{2}/u.test(w[0]) && !/^(h&m|x-|bp|pko|ing|hm)/i.test(w[0])) w.shift(); while (w.length > 1 && /^[^\p{L}\d]+$|^[>»›)]$/u.test(w.at(-1))) w.pop(); return w.join(' ').replace(/[|»›©®]+/g, ' ').replace(/\s+/g, ' ').trim(); };

/* kilka zdjęć tej samej listy: pozycje widoczne na dwóch kolejnych zrzutach liczone są raz */
export function join(P) {
  const all = []; let over = 0, skip = 0;
  P.forEach((p, n) => {
    skip += p.skip || 0; const prev = [...all], used = new Set(), last = all.at(-1); p.rows.forEach((r, j) => {
      const m = prev.find(q => !used.has(q) && q.amt === r.amt && (q.date === r.date || r.nd || q.nd) && (like(q.desc, r.desc) || plain(q.desc) === plain(r.desc) || (q.date === r.date && !r.nd && !q.nd && !like(q.desc, q.desc))));
      if (m) { used.add(m); over++; if (m.nd && !r.nd) { m.date = r.date; m.nd = false; } return; }
      if (r.nd && n && last && !last.nd && j < 12) { r = { ...r, date: last.date }; } all.push(r);
    });
  });
  return { rows: all, over, skip, ok: P.length === 1 && !!P[0].ok, close: P.length === 1 && P[0].ok ? P[0].close : null, photo: true, guessed: all.filter(r => r.g).length, noDate: all.filter(r => r.nd).length };
}
/* słowa z OCR w wiersze; g(x0,y0,x1,y1) mówi, czy tekst jest zielony */
export function lines(W, g = () => false) {
  const L = []; for (const w of W.filter(w => w.s.trim() && w.c > 25).sort((a, b) => (a.y0 + a.y1) - (b.y0 + b.y1))) { const y = (w.y0 + w.y1) / 2, h = w.y1 - w.y0, l = L.findLast(l => Math.abs(l.y - y) < Math.min(l.h, Math.max(h, l.h * .5)) * .55 && !l.W.some(v => Math.min(v.x1, w.x1) - Math.max(v.x0, w.x0) > .4 * Math.min(v.x1 - v.x0, w.x1 - w.x0))); if (l) { l.W.push(w); if (h > 6) l.y = (l.y * (l.W.length - 1) + y) / l.W.length; l.h = Math.max(l.h, h); } else L.push({ y, h, W: [w] }); }
  return L.sort((a, b) => a.y - b.y).map(l => { const K = []; for (const w of l.W.sort((a, b) => a.x0 - b.x0)) { const k = K.at(-1); if (k && w.x0 - k.e < l.h * 1.1) { k.s += ' ' + w.s; k.e = w.x1; k.w.push(w); } else K.push({ x: w.x0, e: w.x1, s: w.s, w: [w] }); } const k = K.at(-1); if (k) k.green = g(k.x, l.y - l.h / 2, k.e, l.y + l.h / 2); return { y: l.y, h: l.h, K }; });
}
