// Kopie zapasowe (JSON, także szyfrowane), eksport CSV i skrót PIN-u.
import { SCHEMA, STORES, upgradeData } from './db.js';
import { isDate } from './core.js';
import * as C from './calc.js';
const b64 = b => { let s = ''; new Uint8Array(b).forEach(x => s += String.fromCharCode(x)); return btoa(s); }, un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), te = new TextEncoder();
const key = async (pw, salt, it) => crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: it }, await crypto.subtle.importKey('raw', te.encode(pw), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
export async function make(data, pw) {
  const clean = { ...data, meta: data.meta.map(m => m.id === 'settings' ? { ...m, lock: null } : m) }, body = { app: 'BALANCE.', schema: SCHEMA, created: new Date().toISOString(), counts: Object.fromEntries(STORES.map(s => [s, clean[s].length])), data: clean };
  if (!pw) return JSON.stringify(body, null, 1);
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), it = 600000;
  return JSON.stringify({ app: 'BALANCE.', enc: 'AES-256-GCM', kdf: 'PBKDF2-SHA256', it, salt: b64(salt), iv: b64(iv), body: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(pw, salt, it), te.encode(JSON.stringify(body)))) });
}
export async function read(txt, pw) {
  let x; try { x = JSON.parse(txt); } catch { throw new Error('Tego pliku nie da się odczytać. Wybierz plik kopii z rozszerzeniem .json.'); }
  if (x?.app !== 'BALANCE.') throw new Error('To nie jest kopia z aplikacji BALANCE.');
  if (x.enc) { if (!pw) return { locked: true }; try { x = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un(x.iv) }, await key(pw, un(x.salt), x.it), un(x.body)))); } catch { throw new Error('Hasło jest nieprawidłowe albo plik jest uszkodzony.'); } }
  if (!(x.schema >= 1)) throw new Error('Kopia jest uszkodzona.'); if (x.schema > SCHEMA) throw new Error('Kopia pochodzi z nowszej wersji aplikacji. Najpierw zaktualizuj aplikację.');
  const d = upgradeData(x.data || {}, x.schema), int = Number.isSafeInteger, id = s => typeof s === 'string' && /^[\w.:-]{1,80}$/.test(s);
  /* sprawdzenie treści: uszkodzona lub podmieniona kopia nie może zepsuć bazy */
  const okAll = STORES.every(s => d[s].every(r => r && typeof r === 'object' && id(r.id) && (!('color' in r) || /^#[0-9a-f]{6}$/i.test(r.color)) && (!('icon' in r) || /^[a-z-]+$/.test(r.icon)))) && d.tx.every(t => C.TYPES[t.type] && int(t.amt) && t.amt > 0 && isDate(t.date) && [t.wallet, t.wallet2, t.cat, t.goal, t.rec].every(v => !v || id(v)) && (!t.splits || t.splits.every(p => int(p.amt)))) && d.wallets.every(w => int(w.start)) && d.goals.every(g => int(g.amt)) && d.budgets.every(b => int(b.amt)) && d.recurring.every(r => int(r.amt) && isDate(r.first) && C.FREQ[r.freq]) && d.shopping.every(w => int(w.price));
  if (!okAll || !d.wallets.length) throw new Error('Kopia zawiera nieprawidłowe dane i nie została wczytana.');
  return { data: Object.fromEntries(STORES.map(s => [s, d[s]])), created: x.created };
}
/* CSV dla polskiego Excela: średnik, przecinek dziesiętny, BOM */
export function csv(S, L = S.tx) {
  const q = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; }, n = g => (g / 100).toFixed(2).replace('.', ','), W = i => i ? C.wallet(S, i).name : '';
  const H = ['Data', 'Godzina', 'Rodzaj', 'Nazwa', 'Sklep lub usługodawca', 'Kategoria', 'Podkategoria', 'Kwota', 'Mój koszt', 'Portfel', 'Do portfela', 'Metoda', 'Charakter', 'Ocena', 'Cel', 'Zapłacił', 'Tagi', 'Notatka'];
  const rows = [...L].sort((a, b) => a.date < b.date ? -1 : 1).flatMap(t => { const f = (c, s, a, m) => [t.date, t.time || '', q(C.TYPES[t.type]), q(t.name), q(t.shop), q(c ? C.cat(S, c).name : ''), q(s), n(a), m === null ? '' : n(m), q(W(t.wallet)), q(W(t.wallet2)), q(t.method), q(C.NATURE[t.nature] || ''), t.rate || '', q(S.goals.find(g => g.id === t.goal)?.name), t.type === 'out' ? (t.payer === 'partner' ? 'Partner' : 'Ja') : '', q((t.tags || []).join(', ')), q(t.note)].join(';'); if (t.splits?.length) { const p = C.parts(t); return t.splits.map((x, i) => f(x.cat, x.sub, x.amt, p[i]?.amt ?? 0)); } return [f(t.cat, t.sub, t.amt, t.type === 'out' || t.type === 'refund' ? C.cost(t) : null)]; });
  return '\ufeff' + [H.join(';'), ...rows].join('\r\n');
}
export const pinHash = async (pin, salt) => b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: un(salt), iterations: 200000 }, await crypto.subtle.importKey('raw', te.encode(pin), 'PBKDF2', false, ['deriveBits']), 256));
export const newSalt = () => b64(crypto.getRandomValues(new Uint8Array(16)));
