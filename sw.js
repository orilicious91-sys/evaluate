// Lets the app open without internet. It only ever touches caches that start with its own name.
const MINE='evaluate-',CACHE=MINE+'v2';
const SHELL=['./','app.css','store.js','engine.js','grade.js','lab.js','qrcode.js','app.js','lab.json','starter.json','manifest.webmanifest','icon-192.png','fonts/marcellus-latin-400-normal.woff2','fonts/nunito-sans-latin-wght-normal.woff2','fonts/nunito-sans-latin-ext-wght-normal.woff2'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith(MINE)&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
  if(e.request.method!=='GET'||!u.href.startsWith(self.registration.scope)||/\.bin$|vocab\.json$/.test(u.pathname))return; // the engine is kept by store.js
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();e.waitUntil(caches.open(CACHE).then(x=>x.put(e.request,c)))}return r}).catch(()=>caches.open(CACHE).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||Response.error())))});
