// Wspólne elementy interfejsu: ikony, pola, arkusze, komunikaty i obsługa zdarzeń.
import { esc, zl, pct, clamp } from './core.js';
import { S } from './state.js';
import * as C from './calc.js';

export const $ = q => document.querySelector(q);
export const ic = (n, c = '') => `<svg class="i ${c}" aria-hidden="true"><use href="#i-${esc(n)}"/></svg>`;
export const UI = { view: 'home', arg: null, back: [], P: {}, views: {}, part: null };
export const X = { F: null, sheet: null, live: null, after: null };
export const A = {};                                           // akcje: data-a="nazwa"

/* ---------- nawigacja ---------- */
export const TABS = [['home', 'Pulpit', 'squares-four'], ['tx', 'Transakcje', 'list-bullets'], ['add', 'Dodaj', 'plus'], ['an', 'Analizy', 'chart-bar'], ['as', 'Asystent', 'chat-circle-text']];
export function go(v, arg = null, keep) { if (!keep) { if (TABS.some(t => t[0] === v) && !arg) UI.back = []; else UI.back.push([UI.view, UI.arg, UI.P, scrollY]); } UI.view = v; UI.arg = arg; UI.P = {}; render(); scrollTo(0, 0); }
export function goBack() { const b = UI.back.pop(); if (!b) return go('home'); [UI.view, UI.arg, UI.P] = b; render(); scrollTo(0, b[3]); }
export function render() {
  if (UI.lock) return; const v = UI.views[UI.view] || UI.views.home; UI.part = null; const full = v.full;
  $('#m').innerHTML = (S.demo && !full ? `<div class="demo">${ic('flask')}<span>Tryb demonstracyjny. Dane są fikcyjne.</span><button data-a="demoOff">Zakończ</button></div>` : '') + v(UI.arg);
  $('#n').hidden = !!full; if (!full) $('#n').innerHTML = `<div>${TABS.map(([k, n, i]) => k === 'add' ? `<button class="plus" data-a="add" aria-label="Dodaj transakcję">${ic(i)}</button>` : `<button data-a="go" data-v="${k}" class="${UI.view === k ? 'on' : ''}" ${UI.view === k ? 'aria-current="page"' : ''}>${ic(i)}<span>${n}</span></button>`).join('')}</div>`;
}
export const head = (t, right = '', sub) => `<header class="head">${UI.back.length ? `<button class="ib" data-a="back" aria-label="Wróć">${ic('caret-left')}</button>` : ''}<h1>${t}</h1><span class="hr">${right}</span></header>${sub ? `<p class="mut lead2">${sub}</p>` : ''}`;
export const btnI = (i, a, l, d = '') => `<button class="ib" data-a="${a}" ${d} aria-label="${l}">${ic(i)}</button>`;

/* ---------- pola formularzy ---------- */
export const fld = (k, l, o = {}) => `<label class="f"><span>${l}</span><input data-f="${k}" id="f-${k}" type="${o.type || 'text'}" ${o.type === 'date' || o.type === 'time' ? '' : `placeholder="${esc(o.ph || '')}"`} ${o.num ? 'inputmode="decimal"' : ''} ${o.int ? 'inputmode="numeric"' : ''} ${o.list ? `list="${o.list}"` : ''} autocomplete="off" ${o.max ? `max="${o.max}"` : ''} value="${esc(X.F[k] ?? '')}"></label>`;
export const area = (k, l, ph = '', rows = 3) => `<label class="f"><span>${l}</span><textarea data-f="${k}" id="f-${k}" rows="${rows}" placeholder="${esc(ph)}">${esc(X.F[k] ?? '')}</textarea></label>`;
export const opts = (o, v) => o.map(([a, b]) => `<option value="${esc(a)}" ${String(v ?? '') === String(a) ? 'selected' : ''}>${esc(b)}</option>`).join('');
export const sel = (k, l, o, re) => `<label class="f"><span>${l}</span><span class="sel"><select data-f="${k}" id="f-${k}" ${re ? 'data-re="1"' : ''}>${opts(o, X.F[k])}</select>${ic('caret-down')}</span></label>`;
export const psel = (k, l, o) => `<span class="sel ps"><select data-p="${k}" aria-label="${l}">${opts(o, UI.P[k])}</select>${ic('caret-down')}</span>`;
export const seg = (k, o, v = X.F?.[k], a = 'set') => `<div class="seg" role="group">${o.map(([x, n]) => `<button data-a="${a}" data-k="${k}" data-v="${esc(x)}" class="${String(v) === String(x) ? 'on' : ''}" aria-pressed="${String(v) === String(x)}">${esc(n)}</button>`).join('')}</div>`;
export const pseg = (k, o) => seg(k, o, UI.P[k], 'pset');
export const chips = (k, o, v = X.F?.[k]) => `<div class="chips">${o.map(([x, n, i]) => `<button data-a="set" data-k="${k}" data-v="${esc(x)}" class="${String(v) === String(x) ? 'on' : ''}" aria-pressed="${String(v) === String(x)}">${i ? ic(i) : ''}${esc(n)}</button>`).join('')}</div>`;
export const tog = (k, l, sub, v = X.F?.[k], a = 'tog') => `<button class="row tg" data-a="${a}" data-k="${k}" role="switch" aria-checked="${!!v}"><span class="g"><span>${l}</span>${sub ? `<span class="mut sm">${sub}</span>` : ''}</span><i class="sw ${v ? 'on' : ''}"></i></button>`;
export const btns = (...b) => `<div class="btns">${b.filter(Boolean).map(([n, a, d = '', c = '']) => `<button class="b ${c}" data-a="${a}" ${d}>${n}</button>`).join('')}</div>`;
export const cats = (all) => S.cats.filter(c => all || !c.off).map(c => [c.id, c.name]);
export const subsOf = id => [['', 'Bez podkategorii'], ...C.cat(S, id).subs.map(s => [s, s])];
export const wallets = f => S.wallets.filter(w => !w.off && (!f || f(w))).map(w => [w.id, w.name]);

/* ---------- elementy treści ---------- */
export const bar = (x, lv = 0, mark) => `<div class="bar l${lv}"><i style="width:${clamp(x, 0, 1) * 100}%"></i>${mark ? `<b style="left:${clamp(mark, 0, 1) * 100}%"></b>` : ''}</div>`;
export const card = (t, body, link) => `<section class="card"><div class="ch"><h2>${t}</h2>${link ? `<button class="lk" data-a="go" data-v="${link[0]}" ${link[2] ? `data-g="${esc(link[2])}"` : ''}>${link[1]}</button>` : ''}</div>${body}</section>`;
export const kv = rows => `<dl class="kv">${rows.map(([a, b, c]) => `<div class="${c || ''}"><dt>${a}</dt><dd class="num">${b}</dd></div>`).join('')}</dl>`;
export const empty = (t, b) => `<div class="card empty"><p>${t}</p>${b || ''}</div>`;
export const catI = (c, big) => `<span class="ci ${big ? 'big' : ''}" style="--c:${esc(c.color)}">${ic(c.icon)}</span>`;
export const recCard = (r, open) => `<details class="card rec s${r.sev}" ${open ? 'open' : ''}><summary><h3>${esc(r.title)}</h3><p>${esc(r.fact)}</p>${ic('caret-down')}</summary><dl>${[['Dane', r.nums], ['Co to oznacza', r.mean], ['Co możesz zrobić', r.act], ['Szacowany efekt', r.eff], ['Ograniczenia', r.lim]].filter(x => x[1]).map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl>${r.go ? `<button class="lk" data-a="goto" data-v="${esc(r.go)}">Zobacz szczegóły</button>` : ''}</details>`;
export const txRow = (t, pick) => {
  const c = C.cat(S, t.splits?.length ? 'x' : t.cat), isC = t.type === 'out' || t.type === 'refund', my = C.mine(t), ico = { in: 'arrow-down-left', transfer: 'arrows-left-right', save: 'piggy-bank', unsave: 'piggy-bank', settle: 'users', alloc: 'target' }[t.type];
  const nm = C.label(t) || (isC ? (t.splits?.length ? 'Wydatek podzielony' : t.sub || c.name) : C.TYPES[t.type]);
  const sub = [t.type === 'refund' ? 'Zwrot' : '', isC ? (t.splits?.length ? t.splits.map(x => C.cat(S, x.cat).name).join(', ') : [c.name, t.sub].filter(x => x && x !== nm)[0]) : t.type === 'transfer' || t.type === 'save' || t.type === 'unsave' ? `${C.wallet(S, t.wallet).name} → ${C.wallet(S, t.wallet2).name}` : nm === C.TYPES[t.type] ? '' : C.TYPES[t.type], (t.payer || 'me') !== 'me' ? 'zapłacił partner' : ''].filter(Boolean).join(', ');
  const v = t.type === 'out' ? '−' + zl(my) : t.type === 'in' || t.type === 'refund' || (t.type === 'settle' && t.dir === 'in') ? '+' + zl(isC ? my : t.amt) : zl(t.amt);
  return `<button class="row" data-a="${pick ? 'pick' : 'edit'}" data-id="${t.id}" ${pick ? `aria-pressed="${pick.has(t.id)}"` : ''}>${pick ? `<i class="cb ${pick.has(t.id) ? 'on' : ''}">${ic('check')}</i>` : ''}${isC ? catI(c) : `<span class="ci" style="--c:#b9bfd2">${ic(ico)}</span>`}<span class="g"><span class="t">${esc(nm)}</span>${sub ? `<span class="mut sm t">${esc(sub)}</span>` : ''}</span><span class="r num ${t.type === 'in' || t.type === 'refund' ? 'pos' : ''}">${v}${isC && my !== t.amt ? `<span class="mut sm">z ${zl(t.amt)}</span>` : ''}</span></button>`;
};
export const pr = x => `<span class="num">${pct(x)}</span>`;

/* ---------- arkusze ---------- */
let opener = null, tt;
export function open(fn, F) { clearTimeout(tt); $('#t').innerHTML = ''; if (F) X.F = F; if (!X.sheet) opener = document.activeElement; X.sheet = fn; X.live = null; draw(true); }
export function close() { X.sheet = X.F = X.live = null; $('#s').innerHTML = ''; document.body.classList.remove('lock'); if (opener?.isConnected) opener.focus({ preventScroll: true }); opener = null; }
export function draw(first) {
  if (!X.sheet) return; const o = $('.sheet .sb'), y = o ? o.scrollTop : 0, cx = [...document.querySelectorAll('.sheet .cs')].map(e => e.scrollLeft); document.body.classList.add('lock');
  $('#s').innerHTML = `<div class="ov"><div class="sheet ${first ? 'up' : ''}" role="dialog" aria-modal="true" tabindex="-1">${X.sheet()}</div></div>`;
  if (first) $('.sheet').focus({ preventScroll: true }); else { $('.sheet .sb').scrollTop = y; document.querySelectorAll('.sheet .cs').forEach((e, i) => e.scrollLeft = cx[i] || 0); }
  if (X.live && $('#live')) $('#live').innerHTML = X.live();
}
export const sh = (t, body, foot = '', left = '') => `<div class="st"><h2>${t}</h2><span>${left}${btnI('x', 'close', 'Zamknij')}</span></div><div class="sb">${body}</div>${foot ? `<div class="sf">${foot}</div>` : ''}`;
export const ask = (t, text, yes, fn, danger) => open(() => sh(t, `<p>${text}</p>`, btns(['Anuluj', 'close'], [yes, 'askYes', '', danger ? 'dan' : 'p'])), { fn });
A.askYes = async () => { const f = X.F.fn; close(); await f(); };

/* ---------- komunikaty ---------- */
export function toast(m, btn) { clearTimeout(tt); $('#t').innerHTML = `<div class="toast"><span>${esc(m)}</span>${btn ? `<button data-a="${btn[1]}">${btn[0]}</button>` : ''}</div>`; tt = setTimeout(() => $('#t').innerHTML = '', btn?.[2] || 5000); }
export const ok = m => toast(m, ['Cofnij', 'undo']);
export const need = (c, m) => { if (!c) toast(m); return !!c; };

/* ---------- pliki ---------- */
export const PREVIEW = !/(github\.io|localhost|127\.0\.0\.1)$/.test(location.hostname);
export async function give(name, type, data) {
  if (PREVIEW) { const d = await window.claude?.use?.('downloads'); if (!d) { toast('Zapis plików nie działa w podglądzie'); return false; } try { await d.save({ filename: name, data: new Blob([data], { type }) }); return true; } catch { return false; } }
  const f = new File([data], name, { type }); try { if (/iP(hone|ad)/.test(navigator.userAgent) && navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }); return true; } } catch (e) { if (e.name === 'AbortError') return false; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); return true;
}
export async function copy(txt) { try { await navigator.clipboard.writeText(txt); toast('Skopiowane'); } catch { toast('Nie udało się skopiować. Zaznacz tekst i skopiuj go ręcznie.'); } }

/* ---------- zdarzenia ---------- */
Object.assign(A, {
  go(d) { go(d.v, d.g || null); }, back: goBack, close,
  goto(d) { const [v, a] = d.v.split(':'); close(); if (v === 'tx') return A.edit({ id: a }); if (v === 'cat') { go('tx'); UI.P.cat = a; return render(); } if (v === 'sim') return go('sim'); if (v === 'wal') return go('wal', a); go({ an: 'an', budgets: 'budgets', goals: 'goals', rec: 'rec', cal: 'cal', shop: 'shop', set: 'set' }[v] || 'home'); },
  set(d) { X.F[d.k] = d.v; X.after?.(d.k); draw(); }, tog(d) { X.F[d.k] = !X.F[d.k]; draw(); },
  pset(d) { UI.P[d.k] = d.v; const y = scrollY; render(); scrollTo(0, y); }
});
const act = async (b, e) => { const f = A[b.dataset.a]; if (!f) return; try { await f(b.dataset, e, b); } catch (x) { console.error(x); toast(x.message || 'Coś poszło nie tak'); } };
export function bind() {
  document.addEventListener('click', e => { if (e.target.classList.contains('ov')) return close(); const m = e.target.closest('[data-tip]'); if (m) tip(m); const b = e.target.closest('[data-a]'); if (b && !b.disabled) act(b, e); });
  document.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') { const m = e.target.closest?.('[data-tip]'); if (m) tip(m); } });
  document.addEventListener('input', e => { const t = e.target, k = t.dataset.f, p = t.dataset.p; if (k && X.F) { X.F[k] = t.value; if (X.live && $('#live')) $('#live').innerHTML = X.live(); const o = t.parentElement.querySelector('output'); if (o) o.textContent = t.dataset.u ? t.dataset.u.replace('#', t.value) : t.value; } else if (p && t.tagName !== 'SELECT') { UI.P[p] = t.value; UI.part ? UI.part() : 0; } });
  document.addEventListener('change', e => { const t = e.target; if (t.dataset.p) { UI.P[t.dataset.p] = t.value; if (t.tagName === 'SELECT' || t.type === 'date') A.pset({ k: t.dataset.p, v: t.value }); } else if (t.dataset.f && X.F) { X.F[t.dataset.f] = t.value; X.after?.(t.dataset.f); if (t.dataset.re) draw(); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && X.sheet) close(); if (e.key === 'Tab' && X.sheet) { const f = [...$('.sheet').querySelectorAll('button,input,select,textarea,a,summary')].filter(x => !x.disabled); if (f.length) { const a = document.activeElement; if (e.shiftKey && (a === f[0] || a === $('.sheet'))) { f.at(-1).focus(); e.preventDefault(); } else if (!e.shiftKey && a === f.at(-1)) { f[0].focus(); e.preventDefault(); } } } });
  /* klawiatura ekranowa iPhone'a: pole ma być widoczne nad klawiaturą */
  const vv = window.visualViewport; if (vv) { const fit = () => { document.documentElement.style.setProperty('--vh', vv.height + 'px'); document.documentElement.style.setProperty('--kb', Math.max(0, innerHeight - vv.height - vv.offsetTop) + 'px'); }; vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); fit(); }
  document.addEventListener('focusin', e => { if (e.target.matches('.sheet input,.sheet textarea,.sheet select')) setTimeout(() => e.target.isConnected && e.target.scrollIntoView({ block: 'nearest' }), 280); });
}
const tip = m => { const o = m.closest('.chart')?.querySelector('.tip'); if (o) o.textContent = m.dataset.tip; };
