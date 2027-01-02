// Lets the app open without internet. It only ever touches caches that start with its own name.
const MINE='evaluate-',CACHE=MINE+'v25';
const SHELL=['./','app.css','store.js','engine.js','glossary.js','look.js','doc.js','translate.js','words.js','ideas.js','reason.js','grade.js','lab.js','rules.js','axes.js','shapes.js','water.js','space.js','three.js','qrcode.js','app.js','lab.json','starter.json','dict-en.txt','dict-fr.txt','dict-enfr.txt','dict-extra.txt','gloss-en.txt','terms-fr-en.txt','facts.txt','manifest.webmanifest','logo3-192.png','marcellus.woff2','nunito.woff2','nunito-ext.woff2'];
// a missing file is skipped, so one lost upload cannot switch off the whole offline mode
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>Promise.allSettled(SHELL.map(u=>c.add(new Request(u,{cache:'reload'}))))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith(MINE)&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
  if(e.request.method!=='GET'||!u.href.startsWith(self.registration.scope)||/\.bin$|vocab\.json$/.test(u.pathname))return; // the engine is kept by store.js
  // 'no-cache' asks the site whether the file changed, so an update shows at the next opening
  e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok){const c=r.clone();e.waitUntil(caches.open(CACHE).then(x=>x.put(e.request,c)))}return r}).catch(()=>caches.open(CACHE).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||Response.error())))});
