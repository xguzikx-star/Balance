// Trwała baza IndexedDB. Prawdziwe dane i dane przykładowe są w dwóch osobnych bazach.
export const SCHEMA = 2;                                      // wersja struktury danych (także w kopiach)
export const STORES = ['tx', 'wallets', 'cats', 'budgets', 'goals', 'recurring', 'shopping', 'meta'];
let db = null, mem = null, name = 'balance';
export const isMemory = () => !!mem;

/* Migracje struktury bazy. Każdy krok tylko dodaje; nigdy nie usuwa danych. */
const MIGRATE = [
  d => STORES.forEach(s => d.createObjectStore(s, { keyPath: 'id' })),                    // 0 -> 1
  (d, t) => { d.createObjectStore('snapshots', { keyPath: 'id' }); t.objectStore('tx').createIndex('date', 'date'); }  // 1 -> 2
];
/* Migracje treści rekordów (używane też przy wczytywaniu starszych kopii). */
export const upgradeData = (data, from) => {
  const x = { ...data };
  STORES.forEach(s => { if (!Array.isArray(x[s])) x[s] = []; });
  if (from < 2) x.tx = x.tx.map(t => ({ pct: 100, payer: 'me', tags: [], ...t }));
  return x;
};
const openReq = n => new Promise((ok, no) => {
  const r = indexedDB.open(n, SCHEMA);
  r.onupgradeneeded = e => { for (let v = e.oldVersion; v < SCHEMA; v++) MIGRATE[v](r.result, r.transaction); };
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('Baza jest otwarta w innej karcie'));
});
export async function open(demo) {
  if (db) { db.close(); db = null; } mem = null; name = demo ? 'balance-demo' : 'balance';
  try { db = await openReq(name); db.onversionchange = () => db.close(); }
  catch (e) { if (e && e.name === 'VersionError') throw e; mem = {}; [...STORES, 'snapshots'].forEach(s => mem[s] = new Map()); }
}
const run = (stores, mode, fn) => new Promise((ok, no) => { const t = db.transaction(stores, mode); let r; t.oncomplete = () => ok(r && 'result' in r ? r.result : r); t.onerror = t.onabort = () => no(t.error); r = fn(t); });
export const all = s => mem ? Promise.resolve([...mem[s].values()].map(x => structuredClone(x))) : run([s], 'readonly', t => t.objectStore(s).getAll());
/* Zapis wielu zmian w jednej transakcji bazy: albo wszystkie, albo żadna. ops: [magazyn, rekord] lub [magazyn, null, id] */
export const write = ops => {
  if (!ops.length) return Promise.resolve();
  if (mem) { ops.forEach(([s, v, id]) => v ? mem[s].set(v.id, structuredClone(v)) : mem[s].delete(id)); return Promise.resolve(); }
  return run([...new Set(ops.map(o => o[0]))], 'readwrite', t => { ops.forEach(([s, v, id]) => v ? t.objectStore(s).put(v) : t.objectStore(s).delete(id)); });
};
export const loadAll = async () => Object.fromEntries(await Promise.all(STORES.map(async s => [s, await all(s)])));
/* Podmiana całej bazy w jednej transakcji (import, przywracanie, usuwanie). */
export const replaceAll = data => {
  if (mem) { STORES.forEach(s => { mem[s] = new Map((data[s] || []).map(x => [x.id, structuredClone(x)])); }); return Promise.resolve(); }
  return run(STORES, 'readwrite', t => STORES.forEach(s => { const o = t.objectStore(s); o.clear(); (data[s] || []).forEach(x => o.put(x)); }));
};
/* Automatyczne kopie bezpieczeństwa przed nadpisaniem; zostają trzy ostatnie. */
export async function snapshot(why) {
  const data = await loadAll(); if (!data.tx.length && !data.wallets.length) return;
  await write([['snapshots', { id: new Date().toISOString(), why, schema: SCHEMA, data }]]);
  const l = (await all('snapshots')).map(x => x.id).sort().reverse(); await write(l.slice(3).map(id => ['snapshots', null, id]));
}
