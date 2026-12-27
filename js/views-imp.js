// Wczytywanie historii z banku: wybór pliku, sprawdzenie i zapis bez duplikatów.
import { today, sum, esc, zl, inp, parseAmt, pl, plain, dRel, dShort, dFull, uid } from './core.js';
import { S, commit, put } from './state.js'; import * as DB from './db.js';
import * as C from './calc.js'; import * as M from './stmt.js'; import { guess } from './parse.js';
import { UI, X, A, $, ic, go, fld, sel, seg, btns, opts, cats, wallets, kv, open, close, draw, sh, ok, need } from './ui.js';

const poz = n => `${n} ${pl(n, 'pozycja', 'pozycje', 'pozycji')}`;
const start = () => { const F = X.F; return sh('Historia z banku', `<p>Pobierz w swoim banku historię konta jako plik CSV albo PDF, a potem wybierz ten plik tutaj.</p><p class="mut">CSV jest dokładniejszy, dlatego wybierz go, jeśli bank daje taką możliwość. Plik jest odczytywany tylko w telefonie i nigdzie nie jest wysyłany.</p>${sel('w', 'Z którego konta jest ta historia?', wallets(w => w.type !== 'cash'))}${F.pw !== undefined ? fld('pw', 'Hasło do pliku PDF', { type: 'password' }) : ''}${F.msg ? `<p class="${F.busy ? 'mut' : 'bad'}" role="alert">${esc(F.msg)}</p>` : ''}`, F.busy ? '' : btns(F.pw !== undefined ? ['Otwórz plik', 'impPwd', '', 'p'] : ['Wybierz plik', 'impPick', '', 'p'], F.pw !== undefined && ['Inny plik', 'impPick'])); };
/* gdy bank używa nieznanego układu, kolumny wskazuje użytkowniczka */
const mapping = () => { const F = X.F, n = Math.max(...F.T.slice(0, 80).map(r => r.length)), row = F.T.find(r => r.some(x => M.date(x))) || F.T[0], O = Array.from({ length: n }, (_, i) => [i, `${i + 1}: ${(row[i] || 'puste').slice(0, 30)}`]), none = [['-1', 'Nie ma']]; return sh('Wskaż kolumny', `<p class="mut">Nie rozpoznaję układu tego pliku. Przy każdej kolumnie widzisz przykładową wartość z pliku.</p>${sel('cd', 'Data', O)}${sel('ca', 'Kwota', O)}${sel('ct', 'Opis lub sklep', O)}${sel('cb', 'Saldo po operacji', [...none, ...O])}${F.msg ? `<p class="bad" role="alert">${esc(F.msg)}</p>` : ''}`, btns(['Dalej', 'impMap', '', 'p'])); };

/* ---------- sprawdzenie ---------- */
const W = () => S.wallets.find(w => w.id === X.F.w);
const choices = out => { const o = S.wallets.filter(w => !w.off && w.id !== X.F.w).map(w => ['t:' + w.id, (out ? 'Przelew na: ' : 'Przelew z: ') + w.name]), s = S.set.opt.shared ? [['set', 'Rozliczenie z partnerem']] : []; return out ? [['', 'Wybierz kategorię'], ...cats().map(([k, n]) => ['c:' + k, n]), ...o, ...s] : [['in', 'Przychód'], ['ref', 'Zwrot zakupu'], ...o, ...s]; };
const isNew = r => r.st === 'new' || (r.st === 'ask' && !r.same);
const calc = () => { const F = X.F; if (!F.touch) F.bal = inp(M.expected(S, W(), F.L, F.R.close)) || '0'; };
const analyse = () => { const F = X.F; F.L = M.compare(S, W(), F.R.rows); F.touch = 0; F.op = {}; calc(); };
const gkey = r => (r.k === 'rec' ? 'rec' + r.rec.id : plain(r.shop || r.desc).slice(0, 40)) + (r.amt < 0 ? '-' : '+');
const groups = () => { const m = new Map(); for (const r of X.F.L.filter(isNew)) { const k = gkey(r); (m.get(k) || m.set(k, []).get(k)).push(r); } return [...m].map(([k, R]) => ({ k, R, v: R[0].k, rec: R[0].k === 'rec', out: R[0].amt < 0, tot: sum(R.filter(r => r.use), r => r.amt), name: R[0].k === 'rec' ? R[0].rec.name : R[0].shop || 'Bez opisu' })).sort((a, b) => (a.v === '' ? 0 : 1) - (b.v === '' ? 0 : 1) || a.rec - b.rec || Math.abs(b.tot) - Math.abs(a.tot)); };
const amt = v => `<span class="num ${v > 0 ? 'pos' : ''}">${v > 0 ? '+' : '−'}${zl(Math.abs(v))}</span>`;
const review = () => {
  const F = X.F, L = F.L, G = groups(), nw = L.filter(isNew), use = nw.filter(r => r.use), have = L.filter(r => r.st === 'have'), skip = L.filter(r => r.st === 'skip'), qs = L.filter(r => r.st === 'ask'), un = G.filter(g => g.v === '' && g.R.some(r => r.use));
  if (!L.length) return sh('Historia z banku', '<p>W tym pliku nie ma żadnych transakcji.</p>', btns(['Wybierz inny plik', 'imp', '', 'p']));
  const warn = F.R.guessed ? `Przy ${F.R.guessed} ${pl(F.R.guessed, 'pozycji', 'pozycjach', 'pozycjach')} nie mam pewności, czy to wydatek, czy wpływ. Sprawdź je przed zapisaniem.` : F.R.unsure ? 'W tym pliku nie mogłam porównać kwot z saldami. Przejrzyj listę przed zapisaniem.' : '';
  return sh('Sprawdź przed zapisem', `<p class="mut sm">${esc(F.name)}. ${dFull(L.lo)} – ${dFull(L.hi)}.</p>${sel('w', 'Konto', wallets(w => w.type !== 'cash'))}
    ${kv([['Nowe transakcje', use.length], ['Już zapisane, pominę je', have.length], ...(qs.length ? [['Do sprawdzenia', qs.length]] : []), ...(skip.length ? [['Pominięte wcześniej', skip.length]] : [])])}
    ${F.R.ok ? '<p class="mut sm">Kwoty zgadzają się z saldami w pliku.</p>' : warn ? `<p class="bad sm">${warn}</p>` : ''}${F.R.skip ? `<p class="bad sm">Pominęłam ${poz(F.R.skip)}: w innej walucie, odrzucone albo bez czytelnej kwoty.</p>` : ''}
    ${qs.length ? `<h3 class="sec">Czy to ta sama transakcja?</h3>${qs.map(r => `<div class="card qk"><div class="hl"><b>${esc(r.shop || 'Z wyciągu')}</b><b class="num">${zl(Math.abs(r.amt))}</b></div><p class="mut sm">Na wyciągu: ${dShort(r.date)}. W aplikacji: ${esc(C.label(r.t) || (r.t.cat ? C.cat(S, r.t.cat).name : C.TYPES[r.t.type]))}, ${zl(r.t.amt)}, ${dShort(r.t.date)}.</p><p class="mut sm">${esc(r.why)}</p><div class="seg" role="group">${[[1, 'Ta sama'], [0, 'Osobna']].map(([v, n]) => `<button data-a="impSame" data-i="${r.i}" data-v="${v}" class="${+r.same === v ? 'on' : ''}" aria-pressed="${+r.same === v}">${n}</button>`).join('')}</div>${r.same && r.fix ? `<p class="mut sm">${r.fix === 'amt' ? `Poprawię kwotę w aplikacji na ${zl(Math.abs(r.amt))}.` : `Przeniosę wpis na konto „${esc(W().name)}”.`}</p>` : ''}</div>`).join('')}` : ''}
    ${G.length ? `<h3 class="sec">Nowe transakcje</h3>${un.length ? `<p class="mut sm">Bez kategorii: ${un.length}. Jeśli ich nie uzupełnisz, trafią do „Pozostałych wydatków”.</p>` : ''}<div class="ig">${G.map((g, j) => `<div class="gi"><button class="row" data-a="impOp" data-k="${esc(g.k)}" aria-expanded="${!!F.op[g.k]}"><span class="g"><span class="t">${esc(g.name)}</span><span class="mut sm">${g.R.length > 1 ? poz(g.R.length) : dShort(g.R[0].date)}${g.R.every(r => !r.use) ? ', pominięte' : ''}</span></span>${amt(g.tot || g.R[0].amt)}${ic(F.op[g.k] ? 'caret-up' : 'caret-down')}</button>${g.rec ? '<p class="mut sm">Potwierdzi zaplanowaną płatność.</p>' : `<span class="sel"><select data-ig="${j}" aria-label="Kategoria: ${esc(g.name)}">${opts(choices(g.out), g.v)}</select>${ic('caret-down')}</span>`}${F.op[g.k] ? g.R.map(r => `<button class="row tg" data-a="impUse" data-i="${r.i}" role="switch" aria-checked="${r.use}"><span class="g"><span class="sm">${dShort(r.date)}, ${zl(Math.abs(r.amt))}</span><span class="mut sm">${esc(M.noteOf(r.desc) || 'Bez opisu')}</span></span><i class="sw ${r.use ? 'on' : ''}"></i></button>`).join('') : ''}</div>`).join('')}</div>` : '<p>Wszystkie transakcje z tego pliku są już w aplikacji.</p>'}
    ${have.length ? `<details class="hv"><summary>Już zapisane (${have.length})</summary>${have.slice(0, 200).map(r => `<p class="hl sm"><span>${dShort(r.date)}, ${esc(r.shop || C.label(r.t))}</span>${amt(r.amt)}</p>`).join('')}</details>` : ''}
    ${L.miss.length ? `<details class="hv"><summary>W aplikacji, ale nie w pliku (${L.miss.length})</summary><p class="mut sm">Bank mógł ich jeszcze nie zaksięgować albo dotyczą innego konta. Nic z nimi nie zrobię.</p>${L.miss.slice(0, 100).map(t => `<p class="hl sm"><span>${dShort(t.date)}, ${esc(C.label(t) || C.TYPES[t.type])}</span>${amt(C.effect(t, F.w))}</p>`).join('')}</details>` : ''}
    <h3 class="sec">Saldo konta</h3>${fld('bal', `Ile masz dziś na koncie „${esc(W().name)}”?`, { num: 1 })}<p class="mut sm">${F.R.close ? `Podpowiadam saldo z pliku (${dShort(F.R.close.date)}) z uwzględnieniem późniejszych wpisów.` : 'Starsza historia nie zmienia obecnego salda. Doliczam tylko nowsze transakcje.'} Popraw kwotę, jeśli w banku widzisz inną.</p>`,
    btns([use.length ? `Zapisz ${use.length} ${pl(use.length, 'transakcję', 'transakcje', 'transakcji')}` : 'Zapisz', 'impSave', '', 'p']));
};
const view = () => { const F = X.F; return F.step === 'map' ? mapping() : F.step === 'rev' ? review() : start(); };
const after = k => { if (X.F.step !== 'rev') return; if (k === 'w') { analyse(); draw(); } if (k === 'bal') X.F.touch = 1; };
document.addEventListener('change', e => { const j = e.target.dataset?.ig; if (j === undefined || !X.F?.L) return; const g = groups()[+j]; g.R.forEach(r => { r.k = e.target.value; r.set = 1; }); e.target.blur(); draw(); });

export async function onStmt(f) {
  const F = X.F; if (!F || !('w' in F)) return; Object.assign(F, { step: '', name: f.name, busy: 1, pw: undefined, msg: 'Odczytuję plik. Przy pierwszym pliku PDF może to potrwać kilka sekund.' }); draw();
  try { if (f.size > 3e7) throw own('Plik jest za duży. Pobierz historię z krótszego okresu.'); F.buf = await f.arrayBuffer(); await parse(F); } catch (e) { fail(F, e); }
}
const fail = (F, e) => { if (X.F !== F) return; F.busy = 0; F.msg = e?.name === 'PasswordException' ? (F.pw ? 'Hasło jest nieprawidłowe.' : 'Ten plik jest zabezpieczony hasłem. Hasła nie zapisuję.') : e?.own ? e.message : !navigator.onLine && /import|module|worker/i.test(e?.message || '') ? 'Do pierwszego odczytu pliku PDF potrzebny jest internet. Potem będzie działać także bez niego.' : 'Nie udało się odczytać tego pliku. Spróbuj pobrać historię jako CSV.'; if (e?.name === 'PasswordException') F.pw = F.pw || ''; else console.error(e); draw(); };
const own = m => Object.assign(new Error(m), { own: 1 });
async function parse(F) {
  const b = new Uint8Array(F.buf.slice(0, 1024)), sig = String.fromCharCode(...b);
  if (sig.includes('%PDF')) { const L = await M.pdfLines(F.buf.slice(0), F.pw || undefined); if (X.F !== F) return; if (L.filter(Boolean).length < 3) throw own('Ten plik PDF jest skanem i nie zawiera tekstu. Pobierz historię z banku jako CSV.'); F.R = M.pdfRows(L); if (!F.R.rows.length) throw own('Nie widzę transakcji w tym pliku PDF. Pobierz historię z banku jako CSV.'); }
  else if (sig.startsWith('PK') || b[0] === 0xd0) throw own('To jest plik Excela. Pobierz z banku historię w formacie CSV.');
  else { F.T = M.table(M.decode(F.buf)); if (F.T.length < 1) throw own('Ten plik jest pusty.'); const c = M.columns(F.T); F.R = c.d >= 0 && (c.amt >= 0 || c.out >= 0) ? M.csvRows(F.T, c) : { rows: [] }; if (!c.sure || !F.R.rows.length) { if (!F.T.some(r => r.some(x => M.date(x)))) throw own('Nie widzę w tym pliku żadnych dat. Sprawdź, czy to historia konta.'); Object.assign(F, { step: 'map', busy: 0, msg: '', cd: Math.max(0, c.d), ca: Math.max(0, c.amt), ct: c.txt[0] ?? 0, cb: c.bal }); return draw(); } }
  F.buf = null; F.busy = 0; F.msg = ''; F.pw = undefined; F.step = 'rev'; analyse(); draw();
}
Object.assign(A, {
  imp(d) { const w = d?.id || (S.wallets.some(x => x.id === X.F?.w) ? X.F.w : '') || C.primary(S)?.id; open(view, { w, step: '', msg: '' }); X.after = after; },
  impPick() { $('#fi').click(); }, async impPwd() { const F = X.F; if (!need(F.pw, 'Wpisz hasło')) return; F.busy = 1; F.msg = 'Odczytuję plik.'; draw(); try { await parse(F); } catch (e) { fail(F, e); } },
  impMap() { const F = X.F; F.R = M.csvRows(F.T, { h: -1, d: +F.cd, amt: +F.ca, out: -1, inn: -1, bal: +F.cb, cur: -1, fee: -1, state: -1, txt: [+F.ct] }); if (!F.R.rows.length) { F.msg = 'W tych kolumnach nie widzę dat i kwot. Wybierz inne.'; return draw(); } F.step = 'rev'; F.msg = ''; analyse(); draw(); },
  impOp(d) { X.F.op[d.k] = !X.F.op[d.k]; draw(); }, impUse(d) { const r = X.F.L.find(x => x.i === +d.i); r.use = !r.use; calc(); draw(); }, impSame(d) { X.F.L.find(x => x.i === +d.i).same = d.v === '1'; calc(); draw(); },
  async impSave() {
    const F = X.F, w = W(), L = F.L; if (!need(/\d/.test(F.bal), 'Wpisz saldo konta')) return; const want = parseAmt(F.bal), batch = uid(), txs = new Map(), rules = { ...S.set.rules }, skip = { ...(S.meta.find(m => m.id === 'imports')?.skip || {}) }, other = S.catMap.has('inne') ? 'inne' : cats()[0][0]; let n = 0, now = Date.now(), sk = 0;
    for (const r of L) {
      const mark = t => ({ ...t, imp: [...(t.imp || []), r.fp] });
      if (r.st === 'have' || (r.st === 'ask' && r.same)) { const t = txs.get(r.t.id) || r.t; if ((t.imp || []).includes(r.fp)) continue; const u = mark(t); if (r.st === 'ask' && r.fix === 'wallet') u.wallet = w.id; if (r.st === 'ask' && r.fix === 'amt') u.amt = Math.abs(r.amt); txs.set(u.id, u); continue; }
      if (r.st === 'skip') continue; if (!r.use) { skip[r.fp] = 1; sk++; continue; }
      const out = r.amt < 0, k = r.k, b = { id: uid() + n, amt: Math.abs(r.amt), date: r.date, name: '', shop: r.shop, cat: '', sub: '', splits: null, wallet: w.id, wallet2: '', goal: '', note: M.noteOf(r.desc), tags: [], payer: 'me', pct: 100, nature: '', rate: 0, rec: '', due: '', at: now + n, nodup: true, imp: [r.fp], batch }; n++;
      const move = (from, to) => { const a = C.isSave(S, from), z = C.isSave(S, to); Object.assign(b, { type: a === z ? 'transfer' : z ? 'save' : 'unsave', wallet: from, wallet2: to }); };
      if (k === 'rec') { const q = r.rec; Object.assign(b, { rec: q.id, due: r.due, shop: q.name }); if (q.kind === 'transfer') move(q.wallet, q.wallet2); else Object.assign(b, { type: q.kind, cat: q.kind === 'out' ? q.cat : '', sub: q.sub || '', pct: q.pct ?? 100 }); }
      else if (k.startsWith('t:')) out ? move(w.id, k.slice(2)) : move(k.slice(2), w.id);
      else if (k === 'in') b.type = 'in'; else if (k === 'set') Object.assign(b, { type: 'settle', dir: out ? 'out' : 'in' });
      else { const g = guess(S, r.shop) || guess(S, r.desc), c = k === 'ref' ? g?.cat || other : k.slice(2) || other; Object.assign(b, { type: k === 'ref' ? 'refund' : 'out', cat: c, sub: g?.cat === c ? g.sub : '' }); if (r.set && k.startsWith('c:') && r.shop) rules[plain(r.shop)] = { cat: c, sub: b.sub }; }
      txs.set(b.id, b);
    }
    /* salda: konto z pliku ma wpisaną kwotę, a dawne przelewy nie zmieniają obecnego salda pozostałych kont */
    const T = [...txs.values()], ws = new Map(), eff = (id, keep) => sum(T, t => { const o = S.tx.find(x => x.id === t.id), a = t.date <= today() && keep(t) ? C.effect(t, id) : 0, z = o && o.date <= today() && keep(t) ? C.effect(o, id) : 0; return a - z; });
    const last = F.touch ? today() : L.hi, from = M.asof(S, w); ws.set(w.id, { ...w, start: w.start + want - (C.balance(S, w) + eff(w.id, () => true)), asof: from > last ? from : last });
    for (const x of S.wallets) if (x.id !== w.id) { const a = M.asof(S, x), d = eff(x.id, t => t.imp.length === 1 && t.batch === batch && t.date <= a); if (d) ws.set(x.id, { ...x, start: x.start - d, asof: a }); }
    const same = L.filter(r => r.st === 'have' || (r.st === 'ask' && r.same)).length; await DB.snapshot('Przed wczytaniem historii z banku'); if (X.F !== F) return; close();
    await commit([...T.map(t => ['tx', t]), ...[...ws.values()].map(x => ['wallets', x]), ['meta', { ...S.set, id: 'settings', rules }], ...(sk ? [['meta', { id: 'imports', skip }]] : [])]); go('tx'); ok(`Dodano: ${n}. Pominięte duplikaty: ${same}`);
  }
});
