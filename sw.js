// Praca bez internetu. Dane użytkowniczki są w IndexedDB i ten plik nigdy ich nie dotyka.
const C='balance-1.8.0-1bdaa564',F=["./", "index.html", "manifest.webmanifest", "css/app.css", "fonts/figtree-ext.woff2", "fonts/figtree.woff2", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "img/swiatlo.jpg", "js/app.js", "js/assist.js", "js/backup.js", "js/calc.js", "js/charts.js", "js/core.js", "js/db.js", "js/demo.js", "js/parse.js", "js/shot.js", "js/state.js", "js/stmt.js", "js/ui.js", "js/views-an.js", "js/views-imp.js", "js/views-main.js", "js/views-mod.js", "js/views-set.js"];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'}))))));
self.addEventListener('message',e=>{if(e.data==='go')self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('balance-')&&x!==C&&x!=='balance-ocr').map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||!u.href.startsWith(self.registration.scope))return;
 if(u.pathname.includes('/ocr/')||u.pathname.includes('/pdf/'))return e.respondWith(caches.open('balance-ocr').then(c=>c.match(e.request).then(m=>m||fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone());return r}))));
 e.respondWith(caches.open(C).then(c=>c.match(e.request,{ignoreSearch:true})).then(m=>m||(e.request.mode==='navigate'?caches.match('index.html'):null)||fetch(e.request)))});
