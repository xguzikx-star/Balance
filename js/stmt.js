// Wyciągi bankowe: odczyt CSV i PDF oraz porównanie z tym, co jest już zapisane. Wszystko dzieje się w telefonie.
import { plain, today, addD, diff, ds, isDate, sum } from './core.js';
import * as C from './calc.js'; import { guess } from './parse.js';

/* ---------- liczby i daty ---------- */
const MON = { sty: 1, lut: 2, mar: 3, kwi: 4, maj: 5, maja: 5, cze: 6, lip: 7, sie: 8, wrz: 9, paz: 10, lis: 11, gru: 12 };
export const date = s => {
  s = String(s ?? '').trim(); let m = s.match(/^(20\d\d)[-./](\d{1,2})[-./](\d{1,2})(?!\d)/), y, mo, d;
  if (m) [, y, mo, d] = m; else if ((m = s.match(/^(\d{1,2})[-./](\d{1,2})[-./](20\d\d)(?!\d)/))) [, d, mo, y] = m; else if ((m = s.match(/^(20\d\d)(\d\d)(\d\d)(?!\d)/))) [, y, mo, d] = m;
  else if ((m = plain(s).match(/^(\d{1,2}) ([a-z]{3,4})[a-z]*\.? (20\d\d)/)) && (MON[m[2]] || MON[m[2].slice(0, 3)])) { d = m[1]; mo = MON[m[2]] || MON[m[2].slice(0, 3)]; y = m[3]; } else return '';
  const r = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`; return isDate(r) ? r : '';
};
/* kwota w groszach albo null, gdy tekst nie jest kwotą */
export const amount = s => {
  let t = String(s ?? '').replace(/[\s\u00a0\u202f']|zł|pln/gi, '').replace(/[−–]/g, '-'); if (!/^[-+]?[\d.,]+-?$/.test(t) || !/\d/.test(t)) return null;
  const neg = /-/.test(t); t = t.replace(/[-+]/g, ''); const i = Math.max(t.lastIndexOf(','), t.lastIndexOf('.')), dec = i >= 0 && t.length - i - 1 <= 2 ? t.slice(i + 1) : '', int = (dec || i === t.length - 1 ? t.slice(0, i) : t).replace(/[.,]/g, '');
  if (!/^\d{0,10}$/.test(int)) return null; const v = +(int || 0) * 100 + +(dec || 0).toString().padEnd(2, '0'); return neg ? -v : v;
};
const signed = s => /^\s*[-+−–]|-\s*(zł|pln)?\s*$/i.test(s);

/* ---------- CSV ---------- */
export const decode = buf => {
  const b = new Uint8Array(buf); if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b); if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b).replace(/^\ufeff/, ''); } catch { return new TextDecoder(!b.some(x => x >= 0x80 && x <= 0x9f) && b.some(x => x === 0xb1 || x === 0xb6 || x === 0xbc) ? 'iso-8859-2' : 'windows-1250').decode(b); }
};
export function table(txt) {
  const L = txt.split(/\r?\n/).slice(0, 60), cnt = d => { const n = L.map(l => l.split(d).length - 1).filter(x => x > 1); return n.length * Math.min(20, C_med(n)); }, d = [';', '\t', ',', '|'].map(x => [cnt(x), x]).sort((a, b) => b[0] - a[0])[0][1];
  const R = []; let r = [], c = '', q = false;
  for (let i = 0; i < txt.length; i++) { const x = txt[i]; if (q) { if (x === '"') { if (txt[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; } else if (x === '"' && !c.trim()) { q = true; c = ''; } else if (x === d) { r.push(c.trim()); c = ''; } else if (x === '\n') { r.push(c.trim()); R.push(r); r = []; c = ''; } else if (x !== '\r') c += x; }
  if (c || r.length) { r.push(c.trim()); R.push(r); } return R.filter(x => x.some(Boolean));
}
const C_med = a => a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0;
const HD = { d1: /^(data (transakcji|operacji|zlecenia|platnosci)|started date|transaction date)/, d2: /^(data|date|completed date|booking date|data (ksiegowania|waluty|rozliczenia|zaksiegowania))/, amt: /^(kwota|amount|wartosc)/, out: /^(obciazeni|wydatk|debet|wyplyw)/, inn: /^(uznani|wplyw|kredyt|przychod)/, bal: /^(saldo|balance)/, cur: /^(waluta|currency)/, fee: /^(fee|oplata|prowizja)$/, state: /^(state|status)/, txt: /(opis|tytul|kontrahent|nadawca|odbiorc|zleceniodawc|szczegol|description|nazwa|typ (transakcji|operacji)|rodzaj)/, no: /(rachun|konto|konta|numer|nr |adres|bank|kategori)/ };
const chain = (R, k = 'bal') => { let a = 0, b = 0, n = 0; for (let i = 1; i < R.length; i++) { if (R[i][k] == null || R[i - 1][k] == null) continue; n++; if (R[i - 1][k] + R[i].amt === R[i][k]) a++; if (R[i][k] + R[i - 1].amt === R[i - 1][k]) b++; } return n ? { ok: Math.max(a, b) / n, asc: a >= b, n } : { ok: 0, asc: true, n: 0 }; };
export function columns(T) {                                  // rozpoznanie kolumn: po nagłówku, a gdy go nie ma, po zawartości
  for (let h = 0; h < Math.min(T.length, 60); h++) {
    const H = T[h].map(x => plain(x).replace(/^#/, '').trim()), f = k => H.findIndex(x => HD[k].test(x)), d = f('d1') >= 0 ? f('d1') : f('d2'); let amt = f('amt'); const out = f('out'), inn = f('inn'); if (d < 0 || (amt < 0 && (out < 0 || inn < 0)) || T[h].some(x => date(x))) continue;
    const acc = H.findIndex(x => /^kwota.*(rachunku|konta)/.test(x)); if (acc >= 0) amt = acc; const cur = H.findIndex((x, i) => i > amt && HD.cur.test(x)), txt = H.map((x, i) => HD.txt.test(x) && !HD.no.test(x.replace(/^(na konto|dane)/, '')) && i !== d && i !== amt ? i : -1).filter(i => i >= 0);
    const ext = txt.at(-1); if (ext !== undefined) for (let i = ext + 1; i < H.length && !H[i]; i++) txt.push(i);   // opis podzielony na kolumny bez nazw
    return { h, d, amt, out, inn, bal: f('bal'), cur: cur >= 0 ? cur : f('cur'), fee: f('fee'), state: f('state'), txt, sure: true };
  }
  const n = C_med(T.map(r => r.length)), B = T.filter(r => r.length === n), share = f => Array.from({ length: n }, (_, i) => B.filter(r => f(r[i])).length / (B.length || 1)), D = share(date), A = share(x => /[.,]\d\d(\D|$)/.test(x) && amount(x) !== null), W = Array.from({ length: n }, (_, i) => sum(B, r => /[a-z]{3}/i.test(r[i]) ? r[i].length : 0) / (B.length || 1)), d = D.findIndex(x => x > .8), a = A.map((x, i) => x > .8 ? i : -1).filter(i => i >= 0);
  let amt = a[0] ?? -1, bal = -1; if (a.length > 1) { const t = (x, y) => chain(B.map(r => ({ amt: amount(r[x]) ?? 0, bal: amount(r[y]) }))).ok; for (const x of a) for (const y of a) if (x !== y && t(x, y) > .7) { amt = x; bal = y; } }
  return { h: -1, d, amt, out: -1, inn: -1, bal, cur: -1, fee: -1, state: -1, txt: W.map((x, i) => x > 4 && i !== d && D[i] < .5 ? i : -1).filter(i => i >= 0), sure: d >= 0 && amt >= 0 && W.some(x => x > 4) && (bal >= 0 || a.length === 1) };
}
export function csvRows(T, c) {
  let skip = 0; const R = [];
  /* pierwszy wiersz pliku bez nagłówka bywa podsumowaniem konta, a nie transakcją */
  const head = c.h < 0 && T.length > 1 && T[0].some(x => /^'?\d{2}[ \d]{10,}'?$/.test(x)) && T[0].some(x => /^PLN$/i.test(x)) ? 1 : c.h + 1;
  for (const r of T.slice(head)) {
    const d = date(r[c.d]); if (!d) continue; let a = c.amt >= 0 ? amount(r[c.amt]?.replace(/[a-z]{3}$/i, '')) : null;
    if (c.amt < 0) { const o = amount(r[c.out]), i = amount(r[c.inn]); a = o ? -Math.abs(o) : i ? Math.abs(i) : null; }
    const cur = c.cur >= 0 ? r[c.cur] : (r[c.amt] || '').match(/[A-Z]{3}$/)?.[0]; if (!a || (cur && !/^(PLN|zł)?$/i.test(cur.trim())) || (c.state >= 0 && /revert|declin|odrzuc|anul/i.test(r[c.state]))) { if (a !== 0) skip++; continue; }
    if (c.fee >= 0) a -= Math.abs(amount(r[c.fee]) || 0);
    R.push({ date: d, amt: a, bal: c.bal >= 0 ? amount(r[c.bal]) : null, desc: c.txt.map(i => r[i]).filter(Boolean).filter((x, i, A) => A.indexOf(x) === i).join(' ').replace(/\s+/g, ' ').trim() });
  }
  return finish(R, skip);
}
function finish(R, skip, note) {
  const c = chain(R), ok = c.n >= 1 && c.ok >= .9; let last = null; if (ok && R.length) last = c.asc ? R.at(-1) : R[0];
  return { rows: (c.asc && !(c.n === 0 && R.length > 1 && R[0].date > R.at(-1).date) ? R : [...R].reverse()), skip, ok, close: last ? { date: last.date, bal: last.bal } : null, note };
}

/* ---------- PDF ---------- */
let lib = null;
const loadPdf = () => lib || (lib = import('../pdf/pdf.min.js').then(p => { p.GlobalWorkerOptions.workerSrc = new URL('pdf/pdf.worker.min.js', document.baseURI).href; return p; }).catch(e => { lib = null; throw e; }));
export async function pdfLines(buf, password) {
  const p = await loadPdf(), task = p.getDocument({ data: new Uint8Array(buf), password, isEvalSupported: false, disableFontFace: true, useSystemFonts: false }); const doc = await task.promise, out = [];
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      const pg = await doc.getPage(n), I = (await pg.getTextContent()).items.filter(x => x.str && x.str.trim()).map(x => ({ x: x.transform[4], y: x.transform[5], w: x.width, h: Math.abs(x.transform[3]) || x.height || 9, s: x.str })).sort((a, b) => b.y - a.y || a.x - b.x), L = [];
      for (const i of I) { const l = L.at(-1); if (l && Math.abs(l.y - i.y) <= Math.max(1.5, i.h * .3)) l.I.push(i); else L.push({ y: i.y, I: [i] }); }
      for (const l of L) { const K = []; for (const i of l.I.sort((a, b) => a.x - b.x)) { const k = K.at(-1), g = k ? i.x - k.e : 99; if (k && g < i.h * .9) { k.s += (g > i.h * .12 && !/\s$/.test(k.s) ? ' ' : '') + i.s; k.e = Math.max(k.e, i.x + i.w); } else K.push({ x: i.x, e: i.x + i.w, s: i.s }); } out.push(K.map(k => ({ x: k.x, e: k.e, s: k.s.replace(/\s+/g, ' ').trim() })).filter(k => k.s)); }
      out.push(null); pg.cleanup();
    }
  } finally { await task.destroy(); }
  return out;
}
const AM = '[-+−–]?\\s?\\d{1,3}(?:[ .\\u00a0]?\\d{3})*,\\d{2}-?(?:\\s?(?:PLN|zł))?', AF = new RegExp('^' + AM + '$', 'i'), AT = new RegExp('^(.*\\D)\\s(' + AM + ')$', 'i'), DA = /^(\d{1,4}[.)]?\s+)?((?:20\d\d[-./]\d\d[-./]\d\d|\d\d[-./]\d\d[-./]20\d\d|\d{1,2} [a-ząćęłńóśźż]{3,12}\.? 20\d\d))(?!\d)\s*/i;
const STOP = /(saldo (poczatkowe|koncowe|z przeniesienia|do przeniesienia|na dzien|otwarcia|zamkniecia|poprzednie)|do przeniesienia|z przeniesienia|suma (obciazen|uznan|wplywow|wydatkow|transakcji|operacji)|^razem|obroty|^strona \d|^\d+ ?\/ ?\d+$|^str\.)/;
export function pdfRows(L) {
  let cols = null, open = null, cur = null; const R = [], mid = k => (k.x + k.e) / 2;
  for (const l of L) {
    if (!l || !l.length) { cur = null; continue; }
    const txt = plain(l.map(k => k.s).join(' ')), hd = l.find(k => /^(obciazeni|wydatki|debet|wyplywy)/.test(plain(k.s))), hc = l.find(k => /^(uznani|wplywy|kredyt)/.test(plain(k.s)));
    if (hd && hc && !l.some(k => AF.test(k.s))) { cols = [mid(hd), mid(hc), hd.e, hc.e]; cur = null; continue; }
    if (STOP.test(txt)) { const a = l.map(k => k.s).filter(s => AF.test(s)); if (a.length && open === null && /poczatk|otwarcia|z przeniesienia|poprzednie/.test(txt)) open = amount(a.at(-1)); cur = null; continue; }
    if (/(^| )saldo( |$)/.test(txt) && /kwota|opis|tytul/.test(txt) && !l.some(k => AF.test(k.s))) { cur = null; continue; }
    let d = '', A = [], W = []; l.forEach((k, i) => { let s = k.s; if (i < 4) { let m; while ((m = s.match(DA))) { const x = date(m[2]); if (!x) break; d = d || x; s = s.slice(m[0].length); } } if (!s.trim()) return; if (AF.test(s)) A.push({ v: amount(s), sg: signed(s), k }); else { const m = s.match(AT); if (m && l.length > 1 && i === l.length - 1) { W.push(m[1]); A.push({ v: amount(m[2]), sg: signed(m[2]), k }); } else if (!/^\d{1,4}[.)]?$/.test(s)) W.push(s); } });
    if (d && A.length) { cur = { date: d, A, W, n: 0 }; R.push(cur); } else if (cur && cur.n++ < 6 && !A.length) cur.W.push(...W); else if (cur && A.length) cur.W.push(...W);
  }
  if (!R.length) return finish([], 0);
  const anyMinus = R.some(r => r.A.some(a => a.v < 0)), make = pick => R.map(r => ({ r, ...pick(r.A) })), wb = make(A => A.length > 1 ? { a: A.at(-2), b: A.at(-1) } : { a: A[0], b: null });
  const near = a => cols && !a.sg ? (Math.min(Math.abs(mid(a.k) - cols[0]), Math.abs(a.k.e - cols[2])) <= Math.min(Math.abs(mid(a.k) - cols[1]), Math.abs(a.k.e - cols[3])) ? -1 : 1) : 0;
  const build = (S, useBal) => S.map((x, i) => { const v = Math.abs(x.a.v), b = useBal && x.b ? x.b.v : null; let s = x.a.v < 0 ? -1 : x.a.sg ? 1 : near(x.a) || (anyMinus ? 1 : 0), g = false;
    if (!s && b !== null) { const p = i ? S[i - 1].b?.v : open, q = S[i + 1]?.b?.v; if (p != null && Math.abs(b - p) === v) s = Math.sign(b - p); else if (q != null && Math.abs(b - q) === v) s = Math.sign(b - q); }
    if (!s) { g = true; s = /przychodz|wplyw|uznanie|wynagrodzen|zwrot|odsetki/.test(plain(x.r.W.join(' '))) ? 1 : -1; } return { date: x.r.date, amt: s * v, bal: b, desc: x.r.W.join(' ').replace(/\s+/g, ' ').trim(), g }; }).filter(x => x.amt);
  const X = build(wb, true), a = finish(X, 0); let o = a;
  if (!a.ok && !cols && chain(X).n > 1) { const b = finish(build(make(A => ({ a: A[0], b: null })), false), 0); if (chain(X).ok < .5) o = b; }
  if (!o.ok) o.close = null; o.unsure = !o.ok; o.guessed = o.rows.filter(r => r.g).length; return o;
}

/* ---------- nazwa sklepu z opisu bankowego ---------- */
const SHOPS = [['biedronk|jeronimo', 'Biedronka'], ['\\blidl', 'Lidl'], ['zabka|^abka\\b', 'Żabka'], ['auchan', 'Auchan'], ['carrefour', 'Carrefour'], ['kaufland', 'Kaufland'], ['\\baldi\\b', 'Aldi'], ['\\bdino\\b', 'Dino'], ['lewiatan', 'Lewiatan'], ['stokrotka', 'Stokrotka'], ['rossmann', 'Rossmann'], ['\\bhebe\\b', 'Hebe'], ['super-?pharm', 'Super-Pharm'], ['sephora', 'Sephora'], ['notino', 'Notino'], ['\\bikea\\b', 'IKEA'], ['pepco', 'Pepco'], ['\\bjysk\\b', 'JYSK'], ['\\baction\\b', 'Action'], ['leroy', 'Leroy Merlin'], ['castorama', 'Castorama'], ['orlen', 'Orlen'], ['\\bshell\\b', 'Shell'], ['circle ?k', 'Circle K'], ['empik', 'Empik'], ['\\bh ?& ?m\\b|hennes', 'H&M'], ['\\bzara\\b', 'Zara'], ['reserved', 'Reserved'], ['sinsay', 'Sinsay'], ['decathlon', 'Decathlon'], ['zalando', 'Zalando'], ['vinted', 'Vinted'], ['allegro', 'Allegro'], ['amazon|amzn', 'Amazon'], ['temu', 'Temu'], ['netflix', 'Netflix'], ['spotify', 'Spotify'], ['disney', 'Disney+'], ['hbo|help\\.max', 'HBO Max'], ['youtube', 'YouTube'], ['apple\\.com|itunes', 'Apple'], ['google', 'Google'], ['openai|chatgpt', 'ChatGPT'], ['anthropic|claude', 'Claude'], ['canva', 'Canva'], ['uber ?\\*? ?eats', 'Uber Eats'], ['\\buber\\b', 'Uber'], ['\\bbolt\\b', 'Bolt'], ['glovo', 'Glovo'], ['pyszne', 'Pyszne'], ['wolt', 'Wolt'], ['mcdonald', "McDonald's"], ['\\bkfc\\b', 'KFC'], ['starbucks', 'Starbucks'], ['intercity|\\bpkp\\b', 'PKP Intercity'], ['zooplus', 'Zooplus'], ['maxi ?zoo', 'Maxi Zoo'], ['media ?expert', 'Media Expert'], ['media ?markt', 'MediaMarkt'], ['x-kom', 'x-kom'], ['medicover', 'Medicover'], ['lux ?med', 'LUX MED']].map(([r, n]) => [new RegExp(r), n]);
const NOISE = /(zakup(u)? przy uzyciu karty( w kraju| za granica)?|platnosc (karta|kartą|blik|web|internetowa|mobilna)( w internecie)?|transakcja (karta|bezgotowkowa|blik|kartą)|zakup (karta|blik|w terminalu)|operacja karta|płatność kartą|przelew (wychodzacy|przychodzacy|zewnetrzny|krajowy|internetowy|natychmiastowy|ekspresowy|elixir|blik|na telefon|zlecenie stale)|zlecenie stale|polecenie zaplaty|tytul( przelewu| platnosci)?:?|lokalizacja:?|adres:?|miasto:?|kraj:?( polska| pol)?|nazwa (nadawcy|odbiorcy):?|(data|godz\.?|czas)( i czas)?( transakcji| operacji| wykonania)?:?|kwota( oryg(inalna|\.))?:?|numer (karty|telefonu|referencyjny|transakcji|rachunku)( nadawcy| odbiorcy)?:?|nr (karty|ref|transakcji)\.?:?|karta:?|visa|mastercard|maestro|debit|blik|payu\*?|przelewy24|paypro|dotpay|tpay|sumup ?\*|zettle_\*|paypal ?\*|www\.|sp\.? z ?o\.? ?o\.?|s\.a\.?|\bpln\b|\bpol\b|\bpl\b|\beur\b|-e-commerce|platnosc|zakup|przelew)/g;
const LETTERS = { ą: 'a', ć: 'c', ę: 'e', ł: 'l', ń: 'n', ó: 'o', ś: 's', ź: 'z', ż: 'z' }, flat = s => s.toLowerCase().replace(/[ąćęłńóśźż]/g, c => LETTERS[c]);
export function shopOf(desc) {
  const p = plain(desc), k = SHOPS.find(x => x[0].test(p)); if (k) return k[1];
  let s = String(desc), f = flat(s); if (f.length === s.length) { const C1 = [...s]; for (const m of f.matchAll(NOISE)) for (let i = m.index; i < m.index + m[0].length; i++) C1[i] = ' '; if (C1.length === s.length) s = C1.join(''); }
  s = s.replace(/\S*\d{3,}\S*|\S*\*{2,}\S*|\d[\d.,:/-]*/g, ' ').replace(/[*|_;:/\\]+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s,.\-+]+|[\s,.\-+]+$/g, '').trim();
  const w = s.split(' ').filter(x => /[a-ząćęłńóśźż]/i.test(x)).slice(0, 4).join(' ').slice(0, 34).trim(); return w ? (w === w.toUpperCase() ? w.toLowerCase().replace(/(^|[\s.-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : w[0].toUpperCase() + w.slice(1)) : '';
}
/* notatka bez numerów rachunków i kart */
export const noteOf = desc => String(desc).replace(/(?:PL\s?)?\d(?:[ -]?\d){9,}|\S*\*{2,}\S*/gi, '').replace(/\s+/g, ' ').trim().slice(0, 160);

/* ---------- porównanie z aplikacją ---------- */
const hash = s => { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a, 33) ^ c; b = Math.imul(b, 31) + c | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
const words = s => plain(s).split(/[^a-z0-9]+/).filter(x => x.length > 2 && !/^\d+$/.test(x) && !/^(sp|zoo|pol|krakow|warszawa|sklep|przelew|platnosc|konto|rata|kart[ay]|blik|zakup)$/.test(x));
export const like = (a, b) => { const x = words(a), y = words(b); return x.some(u => y.some(v => u === v || (u.length > 3 && v.length > 3 && (u.startsWith(v.slice(0, 5)) || v.startsWith(u.slice(0, 5)))))); };
export const asof = (S, w) => { if (w.asof) return w.asof; const a = S.tx.map(t => t.at).filter(x => x > 1e12); return a.length ? ds(new Date(a.reduce((x, y) => Math.min(x, y)))) : today(); };   // od kiedy obowiązuje wpisane saldo; wcześniejsza historia go nie zmienia
export function compare(S, w, rows) {
  const seen = {}, skip = S.meta.find(m => m.id === 'imports')?.skip || {}, own = new Set(), L = rows.map((r, src) => ({ ...r, src })).filter(r => r.date <= today()).map((r, i) => { const o = r.o || r, b = [w.id, o.date, o.amt, plain(o.desc).replace(/[^a-z0-9]/g, '')].join('|'), n = seen[b] = (seen[b] || 0) + 1; return { ...r, i, fp: hash(b + '|' + n), shop: (r.name && shopOf(r.name)) || shopOf(r.desc), st: 'new', use: true }; });
  if (!L.length) return L; const lo = L.reduce((m, r) => r.date < m ? r.date : m, L[0].date), hi = L.reduce((m, r) => r.date > m ? r.date : m, L[0].date);
  const imp = new Map(); for (const t of S.tx) for (const f of t.imp || []) imp.set(f, t);
  for (const r of L) { const t = imp.get(r.fp); if (t) { r.st = 'have'; r.t = t; own.add(t.id); } else if (skip[r.fp]) { r.st = 'skip'; } }
  const near = S.tx.filter(t => t.date >= addD(lo, -8) && t.date <= addD(hi, 8) && !own.has(t.id) && t.type !== 'alloc'), lab = t => [t.shop, t.name].filter(Boolean).join(' ') || (S.recurring.find(x => x.id === t.rec)?.name || ''), P = [];
  const at = new Map(); near.forEach(t => { for (const k of [C.effect(t, w.id)]) if (k) (at.get(k) || at.set(k, []).get(k)).push(t); });
  const free = () => L.filter(r => r.st === 'new'), take = () => { P.sort((a, b) => a.c - b.c); for (const p of P) { if (p.r.st !== 'new' || own.has(p.t.id)) continue; own.add(p.t.id); p.r.t = p.t; p.r.st = p.ask ? 'ask' : 'have'; p.r.same = p.same; p.r.why = p.why; p.r.fix = p.fix; } P.length = 0; };
  for (const r of free()) for (const t of at.get(r.amt) || []) {
    const d = Math.abs(diff(t.date, r.date)), l = lab(t), s = l && (like(l, r.desc) || like(l, r.shop)), mine = (t.imp || []).length > 0; if (d > 6) continue;
    const mv = ['transfer', 'save', 'unsave', 'settle'].includes(t.type), sure = s || (!l && d <= 3) || (mv && d <= 4) || (mine && d <= 1); P.push({ r, t, c: d - (s ? 4 : 0), ask: !sure, same: d <= 1, why: d ? `Ta sama kwota, ${d === 1 ? 'dzień' : d + ' dni'} różnicy, ale inna nazwa.` : 'Ten sam dzień i kwota, ale inna nazwa.' });
  } take();
  const hand = near.filter(t => (!(t.imp || []).length || t.photo) && (t.payer || 'me') === 'me' && ['out', 'in', 'refund'].includes(t.type)), sg = t => t.type === 'out' ? -t.amt : t.amt;
  for (const r of free()) for (const t of hand) { const d = Math.abs(diff(t.date, r.date)); if (d > 3 || own.has(t.id) || Math.sign(sg(t)) !== Math.sign(r.amt)) continue; const s = like(lab(t), r.desc) || like(lab(t), r.shop); if (!s) continue; if (t.wallet !== w.id && sg(t) === r.amt) P.push({ r, t, c: d, ask: true, same: true, fix: 'wallet', why: `Zapisana na koncie „${C.wallet(S, t.wallet).name}”.` }); else if (t.wallet === w.id && !t.splits && sg(t) !== r.amt && Math.abs(sg(t) - r.amt) <= Math.max(200, Math.abs(r.amt) * .05)) P.push({ r, t, c: d + 5, ask: true, same: true, fix: 'amt', why: 'Podobna kwota i ten sam sklep.' }); } take();
  /* zaplanowane płatności: pozycja z wyciągu od razu je potwierdza */
  const Q = []; for (const x of C.planned(S, addD(lo, -7), addD(hi, 7)).filter(x => x.st !== 'paid' && (x.r.payer || 'me') === 'me')) { const e = x.r.kind === 'transfer' ? (x.r.wallet2 === w.id ? x.amt : x.r.wallet === w.id ? -x.amt : 0) : x.r.kind === 'in' ? (C.recW(S, x.r) === w.id ? x.amt : 0) : C.recW(S, x.r) === w.id ? -x.amt : 0; if (!e) continue; for (const r of free()) { const d = Math.abs(diff(x.date, r.date)); if (d > 6 || Math.sign(e) !== Math.sign(r.amt)) continue; const s = like(x.r.name, r.desc), eq = e === r.amt; if ((eq && (s || d <= 4)) || (s && Math.abs(e - r.amt) <= Math.abs(e) * .2)) Q.push({ r, x, c: d - (s ? 4 : 0) + (eq ? 0 : 6) }); } }
  const did = new Set(); Q.sort((a, b) => a.c - b.c).forEach(({ r, x }) => { const k = x.r.id + x.date; if (r.rec || did.has(k)) return; did.add(k); r.rec = x.r; r.due = x.date; });
  for (const r of L) r.k = r.rec ? 'rec' : kind(S, w, r);
  L.miss = near.filter(t => !own.has(t.id) && C.effect(t, w.id) && t.date >= lo && t.date <= hi); L.lo = lo; L.hi = hi; return L;
}
/* podpowiedź rodzaju: c:kategoria, t:portfel (przelew), in, ref, set */
export function kind(S, w, r) {
  const p = plain(r.desc), out = r.amt < 0, main = C.primary(S), W = S.wallets.filter(x => !x.off && x.id !== w.id), by = t => W.find(x => x.type === t)?.id, g = guess(S, r.shop) || guess(S, r.desc);
  if (out && /bankomat|wyplata gotowki|wyplata w bankomacie|\batm\b/.test(p) && by('cash')) return 't:' + by('cash');
  if (out && g?.own) return 'c:' + g.cat;
  if (S.set.partner && S.set.opt.shared && plain(S.set.partner).length > 2 && p.includes(plain(S.set.partner))) return 'set';
  if (S.set.opt.shared && r.shop && (S.set.people || []).includes(plain(r.shop))) return 'set';   // osoba, którą wcześniej wskazano jako partnera
  if (/odsetki/.test(p) && !out) return 'in';
  if (w.type === 'save' && main) return 't:' + main.id;
  if (/oszczedn|lokat|skarbonk/.test(p) && by('save')) return 't:' + by('save');
  if (/przelew wlasny|wewnetrzny|miedzy (swoimi )?(kontami|rachunkami)|na (swoj|wlasny) rachunek/.test(p)) { const x = out ? by('bills') || by('main') || by('save') : main && main.id !== w.id ? main.id : by('save') || by('bills'); if (x) return 't:' + x; }
  if (!out && w.type === 'bills' && main && !/zwrot/.test(p)) return 't:' + main.id;
  if (!out) {                                               // „zwrot” ze sklepu to zwrot zakupu, a od osoby prywatnej najpewniej rozliczenie z partnerem
    if (!/zwrot|refund|storno|oddaje|oddaj/.test(p)) return 'in'; if (/podat|urzad|nadplat/.test(p)) return 'in';
    return SHOPS.some(x => x[0].test(p)) || /refund|storno|zwrot (zakup|towar|srodk|plat|transakc|kart|na kart|za zamow|zamow)/.test(p) || !S.set.opt.shared ? 'ref' : 'set';
  }
  if (w.type === 'bills' && /rata|kredyt|pozyczk/.test(p) && S.cats.some(c => c.id === 'kredyt')) return 'c:kredyt';
  return g ? 'c:' + g.cat : '';
}
/* saldo po imporcie: z wyciągu, a gdy go tam nie ma, obecne saldo zmienione tylko o pozycje nowsze niż ono samo */
export function expected(S, w, L, close) {
  if (close) { const t = S.tx.filter(x => x.date > close.date || (x.date >= addD(close.date, -3) && L.miss?.includes(x) && !(x.imp || []).length)); return close.bal + sum(t, x => x.date <= today() ? C.effect(x, w.id) : 0); }
  const a = asof(S, w); return C.balance(S, w) + sum(L.filter(r => (r.st === 'new' && r.use && r.date > a) || (r.st === 'ask' && !r.same && r.date > a)), r => r.amt) + sum(L.filter(r => r.st === 'ask' && r.same && r.fix === 'amt' && r.t.date > a), r => r.amt - C.effect(r.t, w.id));
}
/* czy wpis dodawany ręcznie jest już na wczytanym wyciągu */
export const already = (S, t, used) => { const s = t.type === 'out' ? -t.amt : t.amt; if (!['out', 'in', 'refund'].includes(t.type) || (t.payer || 'me') !== 'me') return null; return S.tx.filter(x => (x.imp || []).length && !used?.has(x.id) && x.type === t.type && (x.type === 'out' ? -x.amt : x.amt) === s && Math.abs(diff(x.date, t.date)) <= 4).sort((a, b) => like(b.shop, t.shop) - like(a.shop, t.shop) || Math.abs(diff(a.date, t.date)) - Math.abs(diff(b.date, t.date)))[0] || null; };
