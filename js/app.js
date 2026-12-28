// Start aplikacji.
import * as DB from './db.js'; import { S, load, onChange, undo } from './state.js'; import { today, view } from './core.js';
import { UI, X, A, $, bind, render, toast, draw, close, go, PREVIEW } from './ui.js';
import { onPhoto } from './views-main.js'; import './views-an.js'; import './views-mod.js'; import { onStmt } from './views-imp.js'; import { theme, lock, isDemo, onBackup } from './views-set.js';

A.undo = async () => { $('#t').innerHTML = ''; if (await undo()) toast('Cofnięto'); };
onChange(() => { view.round = S.set.roundView; view.hide = !!S.set.hideAmt; theme(); const y = scrollY; render(); scrollTo(0, y); });
let day = today(), hid = 0;
async function start() {
  bind();
  try { await load(isDemo()); } catch (e) { $('#m').innerHTML = '<div class="card"><h2>Nie udało się otworzyć bazy danych</h2><p>Zamknij wszystkie karty z aplikacją i otwórz ją ponownie. Dane nie zostały zmienione.</p></div>'; console.error(e); return; }
  view.round = S.set.roundView; view.hide = !!S.set.hideAmt; theme(); if (!S.set.ready && !S.demo) go('start'); else render(); lock();
  if (DB.isMemory()) toast('Przeglądarka nie pozwala zapisywać danych. Po zamknięciu wszystko zniknie.');
  $('#fo').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length > 1) A.impShots(f); else if (f[0]) onPhoto(f[0]); }; $('#fi').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) onStmt(f); }; $('#fb').onchange = e => { const f = e.target.files[0]; e.target.value = ''; onBackup(f); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { hid = Date.now(); return; } if (hid && Date.now() - hid > 60000) lock(); if (today() !== day) { day = today(); if (!X.sheet) render(); } });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'pin') A.unlock(); });
  if (PREVIEW) { try { const s = await window.claude?.use?.('sample'); if (s) { UI.ai = s; if (UI.view === 'as') render(); } } catch { /* brak integracji */ } }
  else if ('serviceWorker' in navigator) { let had = !!navigator.serviceWorker.controller; const r = await navigator.serviceWorker.register('sw.js').catch(() => null); if (r) { const tell = () => { if (r.waiting && navigator.serviceWorker.controller) toast('Jest nowa wersja aplikacji.', ['Zaktualizuj', 'update', 60000]); }; A.update = () => r.waiting?.postMessage('go'); tell(); r.addEventListener('updatefound', () => { const n = r.installing; n?.addEventListener('statechange', () => n.state === 'installed' && tell()); }); navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) location.reload(); had = true; }); } }
}
start();
