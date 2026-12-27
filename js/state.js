// Stan aplikacji w pamięci + zapis zmian do bazy. Każda zmiana jest listą operacji, którą można cofnąć.
import * as DB from './db.js';
import { DEFAULTS } from './calc.js';
import { uid } from './core.js';

export const COLORS = ['#8fd4f0', '#ffb877', '#6fd6b0', '#ff8f7a', '#f59ab5', '#bfe07a', '#8fb0ff', '#c3a8ff', '#a9c4d6', '#ffd98a', '#5fd0d8', '#b9bfd2'];
const OLD = [['#6f8fd6', '#c4923f', '#2ea38a', '#d17a4e', '#d9708f', '#8fae4f', '#9a8fb8', '#a678d0', '#7d93a8', '#e0a3b4', '#4fa9bd', '#8d7f88'], ['#14805f', '#c08a2e', '#3f6fb0', '#c0573f', '#8a5aa8', '#5f9a3a', '#83a99b', '#a8677f', '#5d7480', '#c6a46b', '#2e8a99', '#7c8783']];
export const ICONS = ['house-line', 'shopping-cart', 'fork-knife', 'coffee', 'tram', 'car', 'gas-pump', 'heartbeat', 'pill', 'flower-lotus', 't-shirt', 'paw-print', 'film-slate', 'book-open', 'airplane-tilt', 'gift', 'graduation-cap', 'repeat', 'device-mobile', 'laptop', 'armchair', 'wrench', 'baby', 'barbell', 'music-notes', 'camera', 'palette', 'umbrella', 'piggy-bank', 'shield-check', 'wallet', 'money', 'bank', 'briefcase', 'star', 'dots-three'];
const c = (id, name, icon, col, subs) => ({ id, name, icon, color: COLORS[col], subs, off: false });
const EAT = ['Restauracje', 'Jedzenie na wynos', 'Kawa i przekąski'];
export const seedCats = () => [
  c('dom', 'Dom i mieszkanie', 'house-line', 0, ['Czynsz', 'Prąd', 'Gaz', 'Woda', 'Internet', 'Wyposażenie', 'Remonty']),
  c('zywnosc', 'Żywność', 'shopping-cart', 1, ['Zakupy spożywcze']),
  c('miasto', 'Jedzenie na mieście', 'fork-knife', 3, EAT),
  c('transport', 'Transport', 'tram', 2, ['Paliwo', 'Komunikacja miejska', 'Parkingi', 'Taksówki', 'Samochód']),
  c('zdrowie', 'Zdrowie', 'heartbeat', 3, ['Lekarze', 'Badania', 'Leki', 'Stomatologia']),
  c('uroda', 'Uroda i pielęgnacja', 'flower-lotus', 4, ['Kosmetyki', 'Fryzjer', 'Zabiegi', 'Pielęgnacja']),
  c('ubrania', 'Ubrania i dodatki', 't-shirt', 7, []),
  c('zwierzeta', 'Zwierzęta', 'paw-print', 5, ['Karma', 'Weterynarz', 'Akcesoria']),
  c('rozrywka', 'Rozrywka i hobby', 'film-slate', 10, ['Książki', 'Kultura', 'Hobby', 'Wyjścia', 'Elektronika']),
  c('podroze', 'Podróże i wakacje', 'airplane-tilt', 6, []),
  c('prezenty', 'Prezenty', 'gift', 9, []),
  c('edukacja', 'Edukacja i rozwój', 'graduation-cap', 6, []),
  c('subskrypcje', 'Subskrypcje', 'repeat', 8, []),
  c('inne', 'Pozostałe wydatki', 'dots-three', 11, [])
].map((x, i) => ({ ...x, pos: i }));
export const loanCat = pos => ({ id: 'kredyt', name: 'Kredyt', icon: 'bank', color: COLORS[6], subs: [], off: false, pos });
export const seedWallets = () => [{ id: 'main', name: 'Konto główne', type: 'main', start: 0, pos: 0 }, { id: 'cash', name: 'Gotówka', type: 'cash', start: 0, pos: 1 }, { id: 'save', name: 'Konto oszczędnościowe', type: 'save', start: 0, pos: 2 }];

export const S = { tx: [], wallets: [], cats: [], budgets: [], goals: [], recurring: [], shopping: [], meta: [], set: structuredClone(DEFAULTS), alerts: { id: 'alerts', read: {}, off: {} }, catMap: new Map(), _paid: null, rev: 0, demo: false };
const OLDHOME = 'split,month,forecast,daily,advice,payments,structure,goals,shared,recent';
/* nowe karty trafiają na swoje domyślne miejsce, a kolejność ustawiona przez użytkowniczkę zostaje */
const order = h => { const o = h.filter(x => DEFAULTS.home.includes(x)); if (!o.length) return [...DEFAULTS.home]; DEFAULTS.home.forEach((k, i) => { if (!o.includes(k)) o.splice(i, 0, k); }); return o; };
const merge = s => ({ ...structuredClone(DEFAULTS), ...s, opt: { ...DEFAULTS.opt, ...(s?.opt) }, alerts: { ...DEFAULTS.alerts, ...(s?.alerts) }, home: order((s?.home || []).join() === OLDHOME ? [] : s?.home || []) });
const derive = () => {
  S.rev++; S._paid = null; S.catMap = new Map(S.cats.map(x => [x.id, x]));
  S.cats.sort((a, b) => a.pos - b.pos); S.wallets.sort((a, b) => a.pos - b.pos);
  S.set = merge(S.meta.find(x => x.id === 'settings')); S.alerts = S.meta.find(x => x.id === 'alerts') || { id: 'alerts', read: {}, off: {} };
};
export async function load(demo) {
  await DB.open(demo); S.demo = !!demo; const d = await DB.loadAll(); DB.STORES.forEach(k => S[k] = d[k]);
  if (!S.cats.length) { const o = [...seedCats().map(x => ['cats', x]), ...seedWallets().map(x => ['wallets', x])]; o.forEach(([k, v]) => S[k].push(v)); await DB.write(o); }
  /* od wersji 1.5.1 jedzenie na mieście jest osobną kategorią; jednorazowo przenosi tam dawne podkategorie żywności */
  if (!S.meta.some(m => m.id === 'mig' && m.miasto)) {
    const o = [], f = S.cats.find(x => x.id === 'zywnosc'), eat = x => x.cat === 'zywnosc' && EAT.includes(x.sub);
    if (f && !S.cats.some(x => x.id === 'miasto' || /^jedzenie na mie/i.test(x.name))) {
      const set = (k, v) => { const i = S[k].findIndex(x => x.id === v.id); if (i < 0) S[k].push(v); else S[k][i] = v; o.push([k, v]); }, mv = x => eat(x) ? { ...x, cat: 'miasto' } : x;
      set('cats', { ...seedCats().find(x => x.id === 'miasto'), pos: f.pos + .5 }); set('cats', { ...f, subs: f.subs.filter(x => !EAT.includes(x)) });
      for (const t of [...S.tx]) if (eat(t) || t.splits?.some(eat)) set('tx', { ...mv(t), splits: t.splits ? t.splits.map(mv) : t.splits });
      for (const r of [...S.recurring]) if (eat(r)) set('recurring', mv(r));
      for (const b of [...S.budgets]) if (b.cats?.includes('zywnosc')) set('budgets', { ...b, cats: [...b.cats, 'miasto'] });   // budżet na żywność liczy to samo co wcześniej
      const s = S.meta.find(m => m.id === 'settings'); if (s?.rules) set('meta', { ...s, rules: Object.fromEntries(Object.entries(s.rules).map(([k, v]) => [k, mv(v)])) });
    }
    const m = { id: 'mig', miasto: 1 }; S.meta.push(m); o.push(['meta', m]); await DB.write(o);
  }
  /* kolory z wcześniejszych wersji wyglądu zamieniane są na obecne */
  const fix = []; for (const k of ['cats', 'goals']) S[k].forEach((x, i) => { for (const o of OLD) { const n = o.indexOf(x.color); if (n >= 0) { S[k][i] = { ...x, color: COLORS[n] }; fix.push([k, S[k][i]]); break; } } }); if (fix.length) await DB.write(fix);
  derive();
}
let undoOps = null; const subs = []; export const onChange = f => subs.push(f);
const apply = ops => ops.map(([k, v, id]) => { id = v ? v.id : id; const i = S[k].findIndex(x => x.id === id), old = i >= 0 ? S[k][i] : null; if (v) { if (i >= 0) S[k][i] = v; else S[k].push(v); } else if (i >= 0) S[k].splice(i, 1); return old ? [k, old] : [k, null, id]; });
export async function commit(ops, undoable = true) {
  if (!ops.length) return; const inv = apply(ops).reverse(); derive();
  try { await DB.write(ops); undoOps = undoable ? inv : undoOps; }
  catch (e) { apply(inv); derive(); subs.forEach(f => f()); throw new Error('Nie udało się zapisać danych w telefonie. Sprawdź, czy jest wolne miejsce.'); }
  subs.forEach(f => f());
}
export const undo = async () => { if (!undoOps) return false; const o = undoOps; undoOps = null; await commit(o, false); return true; };
export const put = (k, v) => [k, { ...v, id: v.id || uid() }];
export const del = (k, id) => [k, null, id];
export const saveSet = (patch, undoable) => commit([['meta', { ...S.set, ...patch, id: 'settings' }]], !!undoable);
export const saveAlerts = patch => commit([['meta', { ...S.alerts, ...patch, id: 'alerts' }]], false);
export async function replace(data) { await DB.replaceAll(data); undoOps = null; await load(S.demo); subs.forEach(f => f()); }
export const dump = () => Object.fromEntries(DB.STORES.map(k => [k, S[k]]));
