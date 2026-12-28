// Wszystkie obliczenia finansowe. Czyste funkcje: S (stan) -> wynik. Kwoty w groszach.
import { addD, addM, diff, dt, mdate, today, monthS, monthE, weekS, wday, sum, share, alloc, mean, median, sd, clamp, plain } from './core.js';

export const TYPES = { out: 'Wydatek', in: 'Przychód', refund: 'Zwrot zakupu', transfer: 'Przelew między portfelami', save: 'Wpłata na oszczędności', unsave: 'Wypłata z oszczędności', settle: 'Rozliczenie z partnerem', alloc: 'Przypisanie do celu' };
export const NATURE = { need: 'Niezbędny', plan: 'Zaplanowany', impulse: 'Impulsywny', opt: 'Opcjonalny' };
export const DEFAULTS = {
  id: 'settings', ready: false, theme: 'dark', cycle: 1, savePlan: 0, warn: [80, 100], roundView: false, partner: '',
  opt: { daily: false, nature: false, rate: false, afford: false, shared: true },
  home: ['split', 'acc', 'month', 'goals', 'saved', 'payments', 'shared', 'daily', 'forecast', 'advice', 'structure', 'recent'], homeOff: [],
  alerts: { budget: true, pace: true, due: true, price: true, big: true, goal: true, shop: true, dup: true, backup: true }, backup: null, lock: null, rules: {}
};
export const cat = (S, id) => S.catMap.get(id) || { id: 'x', name: 'Bez kategorii', icon: 'dots-three', color: '#b9bfd2', subs: [] };
export const wallet = (S, id) => S.wallets.find(w => w.id === id) || { id: '', name: 'Usunięty portfel', type: 'other' };
/* konto na raty i opłaty (typ 'bills'): pieniądze na nim nie są wolne, bo czekają na płatności */
export const primary = S => S.wallets.find(w => !w.off && w.type === 'main') || S.wallets.find(w => !w.off && w.type !== 'save') || S.wallets[0];
export const billAcc = S => S.wallets.filter(w => !w.off && w.type === 'bills');
export const recW = (S, r) => S.wallets.some(w => w.id === r.wallet) ? r.wallet : primary(S)?.id;
export const isSave = (S, id) => wallet(S, id).type === 'save';

/* ---------- skutki transakcji ---------- */
export const mine = t => share(t.amt, t.pct ?? 100);
/* koszt konsumpcyjny: tylko wydatki i zwroty. Przelewy, oszczędności i rozliczenia nigdy nie są kosztem. */
export const cost = t => t.type === 'out' ? mine(t) : t.type === 'refund' ? -mine(t) : 0;
/* koszt rozbity na kategorie; suma części zawsze równa się kosztowi */
export const parts = t => { const c = cost(t); if (!c) return []; if (!t.splits || !t.splits.length) return [{ cat: t.cat, sub: t.sub, amt: c }]; const a = alloc(c, t.splits.map(x => x.amt)); return t.splits.map((x, i) => ({ cat: x.cat, sub: x.sub, amt: a[i] })); };
export const effect = (t, w) => {
  let v = 0; const paid = (t.payer || 'me') === 'me';
  if (t.type === 'out') { if (paid && t.wallet === w) v -= t.amt; }
  else if (t.type === 'refund') { if (paid && t.wallet === w) v += t.amt; }
  else if (t.type === 'in') { if (t.wallet === w) v += t.amt; }
  else if (t.type === 'settle') { if (t.wallet === w) v += t.dir === 'in' ? t.amt : -t.amt; }
  else if (t.type === 'transfer' || t.type === 'save' || t.type === 'unsave') { if (t.wallet === w) v -= t.amt; if (t.wallet2 === w) v += t.amt; }
  return v;
};
export const balance = (S, w, at = today()) => w.start + sum(S.tx, t => t.date <= at ? effect(t, w.id) : 0);
export const funds = (S, at) => sum(S.wallets.filter(w => w.type !== 'save'), w => balance(S, w, at));
export const savings = (S, at) => sum(S.wallets.filter(w => w.type === 'save'), w => balance(S, w, at));
/* rozliczenie z partnerem w częściach: ile on ma oddać, ile ja mam oddać i ile oddał ponad to, co wynika z zapisanych wspólnych wydatków */
export const settle = S => {
  const back = sum(S.tx, t => t.type === 'settle' && t.dir === 'in' ? t.amt : 0), base = partner(S) + back;   // base: stan przed uwzględnieniem jego zwrotów
  return { owes: Math.max(0, base - back), debt: Math.max(0, -base), extra: Math.max(0, back - Math.max(0, base)), back };
};
/* zwrot od partnera przypisany do wydatków: w każdym z nich moja część maleje proporcjonalnie do kwoty */
export const cover2 = (E, ret) => { const A = alloc(ret, E.map(t => t.amt)); return E.map((t, i) => ({ ...t, pct: (t.amt - A[i]) / t.amt * 100 })); };
export const partner = S => sum(S.tx, t => { const me = (t.payer || 'me') === 'me', m = mine(t); return t.type === 'out' ? (me ? t.amt - m : -m) : t.type === 'refund' ? (me ? m - t.amt : m) : t.type === 'settle' ? (t.dir === 'in' ? -t.amt : t.amt) : 0; });

/* ---------- okresy ---------- */
export const cyS = (S, s) => { const d = dt(s), c = S.set.cycle, a = mdate(d.getFullYear(), d.getMonth(), c); return s >= a ? a : mdate(d.getFullYear(), d.getMonth() - 1, c); };
export const cyN = (S, s) => { const d = dt(s); return mdate(d.getFullYear(), d.getMonth() + 1, S.set.cycle); };
export const cyE = (S, s) => addD(cyN(S, s), -1);
export const cyBack = (S, n, from = today()) => { let s = cyS(S, from); while (n-- > 0) s = cyS(S, addD(s, -1)); return s; };
export const range = (kind, s) => { const d = dt(s), y = d.getFullYear(), q = Math.floor(d.getMonth() / 3) * 3; return kind === 'day' ? [s, s] : kind === 'week' ? [weekS(s), addD(weekS(s), 6)] : kind === 'quarter' ? [mdate(y, q, 1), mdate(y, q + 2, 31)] : kind === 'year' ? [y + '-01-01', y + '-12-31'] : [monthS(s), monthE(s)]; };
export const between = (S, a, b) => S.tx.filter(t => t.date >= a && t.date <= b);
export const firstDate = S => S.tx.length ? S.tx.reduce((m, t) => t.date < m ? t.date : m, S.tx[0].date) : today();

/* ---------- podsumowanie zakresu ---------- */
export function totals(L) {
  const r = { inc: 0, exp: 0, save: 0, fix: 0, n: 0, flow: 0 };
  for (const t of L) {
    if (t.type === 'in') r.inc += t.amt;
    const c = cost(t); if (c) { r.exp += c; if (t.rec) r.fix += c; if (t.type === 'out') r.n++; }
    if (t.type === 'save') r.save += t.amt; if (t.type === 'unsave') r.save -= t.amt;
    const paid = (t.payer || 'me') === 'me';
    r.flow += t.type === 'in' ? t.amt : t.type === 'out' && paid ? -t.amt : t.type === 'refund' && paid ? t.amt : t.type === 'settle' ? (t.dir === 'in' ? t.amt : -t.amt) : t.type === 'save' ? -t.amt : t.type === 'unsave' ? t.amt : 0;
  }
  r.vary = r.exp - r.fix; r.rate = r.inc > 0 ? r.save / r.inc : null; r.net = r.inc - r.exp; return r;
}
export const group = (L, key) => { const m = new Map(); for (const t of L) for (const p of parts(t)) { const k = key(t, p); if (k == null || k === '') continue; const x = m.get(k) || { k, amt: 0, n: 0 }; x.amt += p.amt; if (t.type === 'out') x.n++; m.set(k, x); } return [...m.values()].sort((a, b) => b.amt - a.amt); };
export const byCat = L => group(L, (t, p) => p.cat || 'x');
export const bySub = (L, c) => group(L, (t, p) => (p.cat || 'x') === c ? (p.sub || 'Bez podkategorii') : null);
export const label = t => t.shop || t.name || '';
export const byShop = L => { const names = {}; return group(L, t => { const n = label(t); if (!n) return null; const k = plain(n); names[k] = names[k] || n; return k; }).map(x => ({ ...x, name: names[x.k] })); };
export const byDay = L => { const m = {}; for (const t of L) { const c = cost(t); if (c) m[t.date] = (m[t.date] || 0) + c; } return m; };
export const months = (S, n, f = L => totals(L)) => Array.from({ length: n }, (_, i) => { const s = cyBack(S, n - 1 - i), e = cyE(S, s); return { s, e, ...f(between(S, s, e)) }; });

/* ---------- płatności cykliczne ---------- */
export const FREQ = { once: 'jednorazowo', week: 'co tydzień', month: 'co miesiąc', quarter: 'co kwartał', half: 'co pół roku', year: 'co rok', custom: 'co kilka dni' };
const STEP = { month: 1, quarter: 3, half: 6, year: 12 };
export const occ = (r, a, b) => {
  const o = [], end = r.end && r.end < b ? r.end : b; if (r.first > end) return o;
  if (r.freq === 'once') { if (r.first >= a) o.push(r.first); }
  else if (STEP[r.freq]) { const day = dt(r.first).getDate(); let i = 0; if (a > r.first) { const x = dt(a), y = dt(r.first); i = Math.max(0, Math.floor(((x.getFullYear() - y.getFullYear()) * 12 + x.getMonth() - y.getMonth()) / STEP[r.freq]) - 1); } for (; ; i++) { const d = addM(r.first, i * STEP[r.freq], day); if (d > end) break; if (d >= a) o.push(d); } }
  else { const n = r.freq === 'week' ? 7 : Math.max(1, r.n || 30); let d = r.first; if (a > d) d = addD(d, Math.floor(diff(d, a) / n) * n); for (; d <= end; d = addD(d, n)) if (d >= a) o.push(d); }
  return (r.skip && r.skip.length) ? o.filter(d => !r.skip.includes(d)) : o;
};
export const priceAt = (r, d) => { const p = (r.prices || []).filter(x => x.from <= d).pop(); return p ? p.amt : r.amt; };
export const paidSet = S => { if (!S._paid) { S._paid = new Set(S.tx.filter(t => t.rec).map(t => t.rec + '|' + t.due)); } return S._paid; };
/* zaplanowane płatności w zakresie ze stanem: paid | due (przeterminowana) | next */
export const planned = (S, a, b, kind) => S.recurring.filter(r => !kind || r.kind === kind).flatMap(r => occ(r, a, b).map(d => ({ r, date: d, amt: priceAt(r, d), my: share(priceAt(r, d), r.pct ?? 100), st: paidSet(S).has(r.id + '|' + d) ? 'paid' : d < today() ? 'due' : 'next' }))).sort((x, y) => x.date < y.date ? -1 : x.date > y.date ? 1 : 0);
export const open = (S, b, kind) => planned(S, addD(today(), -120), b, kind).filter(x => x.st !== 'paid');
const PER = { week: 365.25 / 7, month: 12, quarter: 4, half: 2, year: 1, once: 0 };
export const yearly = r => Math.round(share(priceAt(r, today()), r.pct ?? 100) * (r.freq === 'custom' ? 365.25 / Math.max(1, r.n || 30) : PER[r.freq]));
export const active = r => r.freq !== 'once' && (!r.end || r.end >= today());
export const payOut = x => (x.r.payer || 'me') === 'me' ? x.amt : 0;            // ile realnie zejdzie z portfela

/* czy na koncie wystarczy na zaplanowane płatności: przebieg salda dzień po dniu, łącznie z regularnymi przelewami */
export function cover(S, w, to = addD(today(), 31)) {
  const t = today(), bal = balance(S, w), ev = [];
  for (const x of open(S, to)) { const from = recW(S, x.r) === w.id, d = x.date < t ? t : x.date; if (x.r.kind === 'out') { if (from && payOut(x)) ev.push({ d, v: -x.amt, x }); } else if (x.r.kind === 'in') { if (from) ev.push({ d, v: x.amt, x }); } else { if (from) ev.push({ d, v: -x.amt, x }); if (x.r.wallet2 === w.id) ev.push({ d, v: x.amt, x }); } }
  ev.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : b.v - a.v);
  let v = bal, min = bal, hit = null; for (const e of ev) { v += e.v; if (v < 0 && !hit) hit = e; min = Math.min(min, v); }
  return { bal, end: v, miss: Math.max(0, -min), date: hit?.d || (bal < 0 ? t : null), hit: hit?.x, to, outs: ev.filter(e => e.v < 0).map(e => e.x), outSum: -sum(ev.filter(e => e.v < 0), e => e.v), inSum: sum(ev.filter(e => e.v > 0), e => e.v) };
}
/* rata kredytu: ile rat zostało i ile razem trzeba jeszcze zapłacić (tylko gdy znana jest data ostatniej raty) */
export function loan(S, r) {
  const L = r.end ? occ(r, addD(today(), -120), r.end).filter(d => !paidSet(S).has(r.id + '|' + d)) : null;
  return { amt: priceAt(r, today()), n: L ? L.length : null, sum: L ? sum(L, d => priceAt(r, d)) : null, last: L?.at(-1) || null, next: open(S, addD(today(), 400)).find(x => x.r.id === r.id) || null };
}

/* ---------- podział dostępnych pieniędzy ---------- */
export function split(S) {
  const t = today(), s = cyS(S, t), e = cyE(S, t), have = funds(S);
  const pay = planned(S, addD(t, 1), addD(t, 62), 'in').find(x => x.st === 'next'), to = pay ? addD(pay.date, -1) : e;
  const bills = open(S, to, 'out'), acc = billAcc(S), own = new Set(acc.map(w => w.id));
  /* rachunki z konta na raty pokrywa jego saldo; z reszty pieniędzy rezerwowany jest zaplanowany przelew albo brakująca kwota, jeśli jest wyższa */
  let aside = 0, miss = 0, top = 0; for (const w of acc) { const b = Math.max(0, balance(S, w)); aside += b; const m = Math.max(0, sum(bills.filter(x => recW(S, x.r) === w.id), payOut) - b); miss += m; top += Math.max(m, sum(open(S, to, 'transfer').filter(x => x.r.wallet2 === w.id && !own.has(recW(S, x.r))), x => x.amt)); }
  const reserved = sum(bills.filter(x => !own.has(recW(S, x.r))), payOut) + top;
  const T = totals(between(S, s, t)), planLeft = Math.max(0, S.set.savePlan - Math.max(0, T.save));
  const shop = sum(S.shopping.filter(x => x.status === 'ok' && (!x.when || x.when <= to)), x => x.price);
  const main = primary(S), bal = main ? balance(S, main) : 0, bill = sum(bills.filter(x => !own.has(recW(S, x.r))), payOut);
  return { have, main, bal, bill, free: bal - bill - top - planLeft - shop, aside, miss, top, reserved, bills, planLeft, shop, safe: have - aside - reserved - planLeft - shop, to, days: diff(t, to) + 1, s, e, T };
}

/* ---------- budżety ---------- */
export const inBudget = (b, t, p) => { if (b.tag && !(t.tags || []).some(x => plain(x) === plain(b.tag))) return false; return !b.cats || !b.cats.length || b.cats.includes(p.cat); };
export const budgetSpent = (S, b, a, z) => { let v = 0, fix = 0; for (const t of S.tx) if (t.date >= a && t.date <= z) for (const p of parts(t)) if (inBudget(b, t, p)) { v += p.amt; if (t.rec) fix += p.amt; } return { v, fix }; };
export const budgetRange = (S, b, d = today()) => b.period === 'week' ? [weekS(d), addD(weekS(d), 6)] : b.period === 'month' ? [cyS(S, d), cyE(S, d)] : [b.from, b.to];
export function budget(S, b, d = today()) {
  const [a, z] = budgetRange(S, b, d); let carry = 0;
  if (b.roll && (b.period === 'month' || b.period === 'week')) {       // przenoszona jest tylko niewykorzystana część, okres po okresie
    let [x, y] = budgetRange(S, b, b.created || a), n = 0;
    while (x < a && n++ < 120) { carry = Math.max(0, b.amt + carry - budgetSpent(S, b, x, y).v); [x, y] = budgetRange(S, b, addD(y, 1)); }
  }
  const { v: spent, fix } = budgetSpent(S, b, a, z), plan = b.amt + carry, left = plan - spent, t = today(), len = diff(a, z) + 1;
  const live = t >= a && t <= z, el = live ? diff(a, t) + 1 : t > z ? len : 0, dl = live ? diff(t, z) + 1 : t > z ? 0 : len;
  const up = live ? sum(open(S, z, 'out').filter(x => !b.tag && (!b.cats?.length || b.cats.includes(x.r.cat))), x => x.my) : 0;
  const proj = live && (el >= 5 || (b.period === 'week' && el >= 3)) ? Math.round((spent - fix) / el * len) + fix + up : null;
  const w = b.warn && b.warn.length ? b.warn : S.set.warn, use = plan > 0 ? spent / plan : spent > 0 ? 9.99 : 0;
  return { a, z, plan, carry, spent, left, use, dl, perDay: dl ? Math.floor(Math.max(0, left) / dl) : 0, proj, over: proj !== null ? proj - plan : null, live, level: use * 100 >= Math.max(...w) ? 2 : use * 100 >= Math.min(...w) ? 1 : 0 };
}

/* ---------- cele ---------- */
export const goalSaved = (S, g) => sum(S.tx, t => t.goal !== g.id ? 0 : t.type === 'save' ? t.amt : t.type === 'unsave' ? -t.amt : t.type === 'alloc' ? (t.dir === 'out' ? -t.amt : t.amt) : 0);
export const unassigned = S => savings(S) - sum(S.goals, g => goalSaved(S, g));   // oszczędności nieprzypisane do żadnego celu
export function goal(S, g, monthly = g.monthly || 0) {
  const got = goalSaved(S, g), left = Math.max(0, g.amt - got), t = today();
  const mo = g.due ? Math.max(0, diff(t, g.due) / 30.44) : null, need = mo === null ? null : mo < 1 ? left : Math.ceil(left / Math.ceil(mo));
  const n = left && monthly > 0 ? Math.ceil(left / monthly) : left ? null : 0;
  return { got, left, use: g.amt ? clamp(got / g.amt, 0, 1) : 0, need, n, eta: n === null ? null : n > 1200 ? null : addM(t, n), late: !!(left && g.due && (g.due < t || (n !== null && addM(t, n) > g.due) || (n === null))) };
}

/* ---------- tempo wydatków i prognoza ---------- */
export function pace(S) {                                     // zmienne wydatki z portfela (bez cyklicznych) na dzień
  const t = today(), f = firstDate(S), hist = S.tx.length ? diff(f, t) + 1 : 0, n = Math.min(12, Math.floor(hist / 7)), w = [];
  const L = S.tx.filter(x => !x.rec && x.date <= t && x.date > addD(t, -7 * Math.max(n, 1)) && ((x.type === 'out' || x.type === 'refund') && (x.payer || 'me') === 'me'));
  for (let i = 0; i < n; i++) { const b = addD(t, -7 * i), a = addD(b, -6); w.push(sum(L.filter(x => x.date >= a && x.date <= b), x => x.type === 'out' ? x.amt : -x.amt)); }
  if (!n) return { hist, base: 0, low: 0, high: 0, level: 0 };
  const m = median(w), top = m > 0 ? m * 3 : Infinity, c = w.map(x => Math.min(x, top)), avg = Math.max(0, mean(c)), dev = Math.max(sd(c) * .6, avg * .1);
  return { hist, base: avg / 7, low: Math.max(0, avg - dev) / 7, high: (avg + dev) / 7, level: hist < 28 ? 0 : hist < 84 ? 1 : 2, weeks: n };
}
export const season = (S, d) => {                             // sezonowość dopiero przy co najmniej 13 miesiącach historii
  const t = today(), f = firstDate(S); if (diff(f, t) < 395) return 1; const y = addM(monthS(d), -12); if (y < f) return 1;
  const v = (a, b) => sum(between(S, a, b).filter(x => !x.rec), cost) / (diff(a, b) + 1), avg = v(addM(monthS(t), -12), addD(monthS(t), -1)); return avg > 0 ? clamp(v(y, monthE(y)) / avg, .7, 1.5) : 1;
};
/* prognoza dostępnych środków do dnia `to`; adj: {inc, fix, vary(mnożnik), once, save} do symulatorów */
export function forecast(S, to, adj = {}) {
  const t = today(), P = pace(S), dayN = diff(t, to), step = dayN > 120 ? 7 : 1, inn = open(S, to, 'in').filter(x => x.date > t), outp = open(S, to, 'out');
  const sc = {}, sea = d => sc[d.slice(0, 7)] ??= season(S, d);
  const mk = (rate, ki) => {
    let v = funds(S) - (adj.once || 0); const pts = [{ d: t, v }]; let last = t, cs = cyS(S, t), saveLeft = Math.max(0, (adj.save ?? S.set.savePlan) - Math.max(0, totals(between(S, cs, t)).save));
    v -= sum(outp.filter(x => x.date <= t), payOut);          // zaległe płatności obciążają prognozę od razu
    let ce = cyE(S, t);
    for (let d = addD(t, 1); d <= to; d = addD(d, 1)) {
      v += sum(inn.filter(x => x.date === d), x => Math.round((x.amt + (x.r.freq === 'once' ? 0 : adj.inc || 0)) * ki)) - sum(outp.filter(x => x.date === d), payOut) - rate * (adj.vary ?? 1) * sea(d);
      if (d.slice(8) === '01' && adj.fix) v -= adj.fix;
      if (d === ce) { v -= saveLeft; saveLeft = adj.save ?? S.set.savePlan; ce = cyE(S, addD(d, 1)); }
      if (diff(last, d) >= step || d === to) { pts.push({ d, v: Math.round(v) }); last = d; }
    }
    return { pts, end: Math.round(v), min: Math.min(...pts.map(p => p.v)) };
  };
  return { to, P, base: mk(P.base, 1), low: mk(P.high, .95), high: mk(P.low, 1), bills: sum(outp, payOut), inc: sum(inn, x => x.amt) };
}

/* ---------- wykrywanie ---------- */
export function detectRecurring(S) {
  const m = new Map(), from = addD(today(), -400); for (const t of S.tx) if (t.type === 'out' && !t.rec && t.date >= from && label(t)) { const k = plain(label(t)); (m.get(k) || m.set(k, []).get(k)).push(t); }
  const known = S.recurring.map(r => plain(r.name)), r = [];
  for (const [k, L] of m) {
    if (L.length < 3 || known.some(x => x && (x.includes(k) || k.includes(x)))) continue; L.sort((a, b) => a.date < b.date ? -1 : 1);
    const g = L.slice(1).map((t, i) => diff(L[i].date, t.date)), md = median(g), am = median(L.map(t => t.amt));
    const fr = md >= 27 && md <= 33 ? 'month' : md >= 6 && md <= 8 ? 'week' : md >= 85 && md <= 97 ? 'quarter' : null;
    if (!fr || g.some(x => Math.abs(x - md) > Math.max(2, md * .15)) || L.some(t => Math.abs(t.amt - am) > am * .15) || diff(L[L.length - 1].date, today()) > md * 1.6) continue;
    const z = L[L.length - 1]; r.push({ key: k, name: label(z), amt: z.amt, freq: fr, n: L.length, cat: z.cat, sub: z.sub, wallet: z.wallet, last: z.date, next: fr === 'week' ? addD(z.date, 7) : addM(z.date, fr === 'month' ? 1 : 3) });
  } return r;
}
export function duplicates(S, days = 45) { const m = new Map(), o = [], a = addD(today(), -days); for (const t of S.tx) if (t.date >= a && t.type !== 'alloc') { const k = [t.type, t.date, t.amt, plain(label(t))].join('|'); if (m.has(k)) { if (!t.nodup) o.push([m.get(k), t]); } else m.set(k, t); } return o; }
export function unusual(S, days = 30) {                       // co najmniej 3x mediana kategorii i 100 zł
  const a = addD(today(), -days), h = {}; for (const t of S.tx) if (t.type === 'out' && !t.rec) (h[t.cat] = h[t.cat] || []).push(mine(t));
  return S.tx.filter(t => t.type === 'out' && !t.rec && t.date >= a && mine(t) >= 10000 && h[t.cat].length >= 6 && mine(t) >= median(h[t.cat]) * 3).map(t => ({ t, med: median(h[t.cat]) }));
}
export const natureShare = L => { const m = { need: 0, plan: 0, impulse: 0, opt: 0, none: 0 }; for (const t of L) m[t.nature || 'none'] += cost(t); return m; };
