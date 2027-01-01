// Definitions on websites. You choose every website yourself, in Settings. This list is not shown anywhere: it is only what the app knows
// about some addresses, for when you add one of them. Wikipedia and Wiktionary can be read directly, and Merriam-Webster with a free key.
// The others do not let apps read them: they open in a tab, and you bring back the sentence, or the whole page, with copy and paste.
const Look=(()=>{
const enc=encodeURIComponent,W=(h,name,label)=>({name,label,api:`https://${h}.wikipedia.org/w/api.php`,home:h,lic:1});
// a search limited to one website, for sites whose own search cannot be opened from outside
// a website without a search address of its own is searched with Google, inside that website only
const within=h=>w=>'https://www.google.com/search?q='+enc(`${w} site:${h}`),H=(name,host,f)=>({name,host,at:within(host),list:true,f});
const SITES={
  en:{...W('en','Wikipedia','Wikipedia EN'),f:'General'},
  simple:{...W('simple','Simple Wikipedia','Wikipedia easy EN'),f:'General'},
  fr:{...W('fr','Wikipédia','Wikipedia FR'),f:'General'},
  wt:{name:'Wiktionary',label:'Wiktionary EN',read:wiktionary,at:w=>'https://en.wiktionary.org/wiki/'+enc(w.trim().replace(/ /g,'_')),lic:1,f:'General'},
  wf:{name:'Wiktionnaire',label:'Wiktionnaire FR',read:wiktionnaire,at:w=>'https://fr.wiktionary.org/wiki/'+enc(w.trim().toLowerCase().replace(/ /g,'_')),lic:1,f:'General'},
  wn:{name:'WordNet',label:'WordNet, built in',read:built,f:'General'},
  mw:{name:'Merriam-Webster',at:w=>'https://www.merriam-webster.com/dictionary/'+enc(w),read:webster,key:true,f:'General'},
  eb:{name:'Britannica',at:w=>'https://www.britannica.com/search?query='+enc(w),list:true,f:'General'},
  la:{name:'Larousse',at:w=>'https://www.larousse.fr/dictionnaires/francais/'+enc(w.toLowerCase()),f:'General'},
  gfg:H('GeeksforGeeks','geeksforgeeks.org','Computer science'),
  mdn:{name:'MDN',host:'developer.mozilla.org',at:w=>'https://developer.mozilla.org/en-US/search?q='+enc(w),list:true,f:'Computer science'},
  tt:{name:'TechTerms',host:'techterms.com',at:w=>'https://techterms.com/definition/'+enc(w.trim().toLowerCase().replace(/\s+/g,'_')),f:'Computer science'},
  mt:H('MathWorld','mathworld.wolfram.com','Maths'),
  bm:H('Bibm@th','bibmath.net','Maths'),
  hp:H('HyperPhysics','hyperphysics.phy-astr.gsu.edu','Physics')};
// a saved choice, a short name or a website of yours, becomes a site
const own=x=>({name:x.n,host:x.h,at:within(x.h),list:true});
const site_=x=>typeof x==='string'?SITES[x]&&{k:x,...SITES[x]}:x?.h?{k:'h:'+x.h,...own(x)}:null;
const list=L=>(L||[]).map(site_).filter(Boolean);
const key={get(){try{return localStorage.getItem('evaluate:webster')||''}catch{return''}},set(v){try{v?localStorage.setItem('evaluate:webster',v):localStorage.removeItem('evaluate:webster')}catch{}}};
const reads=s=>!!(s.api||s.read&&(!s.key||key.get()));
const HOSTS={'wikipedia.org':'Wikipedia','merriam-webster.com':'Merriam-Webster','britannica.com':'Britannica','larousse.fr':'Larousse','fr.wiktionary.org':'Wiktionnaire','wiktionary.org':'Wiktionary','geeksforgeeks.org':'GeeksforGeeks','developer.mozilla.org':'MDN','techterms.com':'TechTerms','mathworld.wolfram.com':'MathWorld','bibmath.net':'Bibm@th','hyperphysics.phy-astr.gsu.edu':'HyperPhysics','wordnet.princeton.edu':'WordNet'};
// only real web addresses can become a link
function safe(u){try{u=String(u||'').trim();if(!/^[a-z][\w+.-]*:/i.test(u))u='https://'+u;const x=new URL(u);return/^https?:$/.test(x.protocol)&&/\.[a-z]/i.test(x.hostname)&&!x.username?x.href:null}catch{return null}}
const site=u=>{const h=new URL(u).hostname.replace(/^www\./,'');if(h==='simple.wikipedia.org')return'Simple Wikipedia';for(const k in HOSTS)if(h===k||h.endsWith('.'+k))return HOSTS[k];return h};
const title=u=>{try{const p=decodeURIComponent(new URL(u).pathname).split('/').filter(x=>x&&!/^\d+$/.test(x)).pop()||'';return p.replace(/[_+-]+/g,' ').slice(0,60)}catch{return''}};
const cap=(s,n)=>s.length<=n?s:s.slice(0,n).replace(/\s+\S*$/,'')+'…';
// the text of an article, without what a page of plain text cannot show
const noTex=t=>t.replace(/(?:\n[^\n]{0,4})*\n?[^\n]*\{\\displaystyle ([^\n]*)\}/g,(m,x)=>' '+x.replace(/\\[a-z]+|[{}]/gi,' ').replace(/\s+/g,' ')+' ');
const tidy=t=>(/\{\\displaystyle/.test(t||'')?noTex(t):String(t||'')).replace(/[\u2060\u200b\ufeff]/g,'').replace(/\(\s*[;,]?\s*\)/g,'').replace(/[ \t]+/g,' ').replace(/ +([,.;:])/g,'$1').replace(/\n{2,}/g,'\n').trim();
// a page cut in its parts: [{h: title, l: depth, p: [paragraphs]}]. Lists of links at the end are left out
const END=/^(?:see also|references?|notes?(?: and references)?|further reading|external links|bibliography|sources?|citations|footnotes|works cited|voir aussi|notes? et références|références?|bibliographie|liens externes|articles connexes|annexes|other websites|related pages)$/i;
function parts(t){const out=[{h:'',l:1,p:[]}];let skip=0;for(const raw of tidy(t).split('\n')){const x=raw.trim(),m=/^(={2,})\s*(.+?)\s*\1$/.exec(x);if(m){const l=m[1].length;if(skip&&l>skip)continue;skip=END.test(m[2])?l:0;if(!skip)out.push({h:m[2],l,p:[]})}else if(x&&!skip)out.at(-1).p.push(x)}
  return out.filter((x,i)=>x.p.length||out[i+1]?.l>x.l)}
const inApp=u=>{try{return/^[a-z-]+\.wikipedia\.org$/.test(new URL(u).hostname)&&/\/wiki\/|[?&]title=/.test(u)}catch{return false}};
// the whole page, from its address
async function article(u){const x=new URL(u),t=x.searchParams.get('title')||decodeURIComponent(x.pathname.replace(/^\/wiki\//,''));const r=await get(x.origin+'/w/api.php?'+new URLSearchParams({action:'query',prop:'extracts|info',inprop:'url',explaintext:1,titles:t.replace(/_/g,' '),redirects:1,format:'json',formatversion:2,origin:'*'}),'Wikipedia');
  const p=(await r?.json())?.query?.pages?.[0];if(!p?.extract)throw'Wikipedia has no page with that name.';return{u:safe(p.fullurl)||u,n:p.title,w:site(u),secs:parts(p.extract)}}
// text copied from another website, cut in paragraphs
const pasted=t=>{const L=t.replace(/\r/g,'').split(/\n+/).map(x=>x.replace(/\s+/g,' ').trim()).filter(x=>x.length>1);return[{h:'',l:1,p:L.flatMap(x=>x.length>1400?x.match(/(?:[^.!?]+[.!?]+\s*){1,5}|[^.!?]+$/g)||[x]:[x])}]};
// the first sentence of an article
function first(t){t=String(t||'').replace(/[\u2060\u200b\ufeff]/g,'').trim().split(/\n+/)[0].replace(/\(\s*[;,]?\s*\)/g,'').replace(/\s+([,.;:])/g,'$1').replace(/\s+/g,' ');
  const re=/[.!?](?=\s+["“«(]?[\p{Lu}\d])/gu;let m,end=t.length;const open=u=>(u.match(/\(/g)||[]).length>(u.match(/\)/g)||[]).length;while(m=re.exec(t))if(!open(t.slice(0,m.index))&&!/(?:^|[\s(])(?:e\.g|i\.e|ca?|cf|vs|st|dr|mr|mrs|etc|p\. ex|\p{L})\.$/iu.test(t.slice(0,m.index+1))){end=m.index+1;break}
  return cap(t.slice(0,end).replace(/[,:;]?\s*(?:assuming)?\s*:$/,'.'),420)}
// what comes after "is": "Velocity is a measurement of speed…" gives "A measurement of speed…"
function core(s){let t=s,u;do{u=t;t=t.replace(/\s*\([^()]*\)/g,'')}while(t!==u);
  const m=/(?<![\p{L}])(?:is|are|was|were|refers? to|means|est|sont|était|désigne|représente|correspond à)(?![\p{L}])\s+(.+)$/u.exec(t);t=(m?m[1]:t).replace(/\s+([,.;:])/g,'$1').replace(/[\s,;:.…]+$/,'');
  return t?cap(t[0].toUpperCase()+t.slice(1),260)+'.':''}
async function ask(api,q){const p=new URLSearchParams({action:'query',generator:'search',gsrsearch:q,gsrlimit:6,prop:'extracts|info|pageprops',exintro:1,explaintext:1,exlimit:'max',inprop:'url',ppprop:'disambiguation',redirects:1,format:'json',formatversion:2,origin:'*'});
  let r;try{r=await fetch(api+'?'+p,{signal:AbortSignal.timeout?.(12000),credentials:'omit'})}catch{throw navigator.onLine===false?'No internet right now.':'Wikipedia did not answer. Try again.'}
  if(r.status===429)throw'Wikipedia asks to wait a minute.';if(!r.ok)throw'Wikipedia did not answer. Try again.';
  const j=await r.json();if(j.error)throw/ratelimit|maxlag/.test(j.error.code)?'Wikipedia asks to wait a minute.':'Wikipedia could not search for that.';
  return(j.query?.pages||[]).sort((a,b)=>a.index-b.index).filter(x=>x.pageprops?.disambiguation===undefined&&x.extract&&safe(x.fullurl)).map(x=>({u:x.fullurl,n:x.title,s:first(x.extract),i:tidy(x.extract)}))}
// the word alone, and the word with its context: the page of that name comes first, then "Server (computing)", then the others in turn
async function search(k,word,context){const api=(k.api?k:SITES[k]).api,[a,b]=await Promise.all([ask(api,word),context?ask(api,word+' '+context).catch(()=>[]):[]]);
  const w=word.toLowerCase(),A=[...a,...b],same=x=>x.n.toLowerCase()===w,near=x=>x.n.toLowerCase().startsWith(w+' ('),mix=Array.from({length:Math.max(a.length,b.length)},(_,i)=>[b[i],a[i]]).flat().filter(Boolean),L=[...A.filter(same),...A.filter(near),...mix],seen=new Set;return L.filter(x=>!seen.has(x.u)&&seen.add(x.u)).slice(0,8)}
const get=async(u,name)=>{let r;try{r=await fetch(u,{signal:AbortSignal.timeout?.(12000),credentials:'omit'})}catch{throw navigator.onLine===false?'No internet right now.':name+' did not answer.'}if(r.status===404)return null;if(r.status===429)throw name+' asks to wait a minute.';if(!r.ok)throw name+' did not answer.';return r};
const plain=h=>{const d=new DOMParser().parseFromString(String(h||''),'text/html');d.querySelectorAll('style,script,.maintenance-line').forEach(x=>x.remove());return d.body.textContent.replace(/\s+/g,' ').trim()};
async function wiktionary(w){const one=async t=>{const r=await get('https://en.wiktionary.org/api/rest_v1/page/definition/'+enc(t.trim().replace(/ /g,'_')),'Wiktionary');return r?r.json():null};
  const j=await one(w)||(w!==w.toLowerCase()?await one(w.toLowerCase()):null);if(!j)return[];const u='https://en.wiktionary.org/wiki/'+enc(w.trim().replace(/ /g,'_')),out=[];
  for(const l of['en','fr'])for(const e of j[l]||[])for(const d of e.definitions||[]){const t=plain(d.definition);if(t&&t.length>8&&!/^(?:alternative|obsolete|misspelling|plural of|initialism of|third-person|present participle|simple past)/i.test(t))out.push({u:u+'#'+(l==='en'?'English':'French'),n:w,s:cap(t,420),pos:(e.partOfSpeech||'').toLowerCase()})}
  return out.slice(0,12)}
// the French Wiktionary gives its page as text: under each kind of word, one line for the word, then one line per meaning
async function wiktionnaire(w){const r=await get('https://fr.wiktionary.org/w/api.php?'+new URLSearchParams({action:'query',prop:'extracts',explaintext:1,titles:w.trim().toLowerCase(),redirects:1,format:'json',formatversion:2,origin:'*'}),'Wiktionnaire');const t=(await r?.json())?.query?.pages?.[0]?.extract||'',out=[];
  const fr=t.split(/^== *(?=[^=])/m).find(x=>/^Français/.test(x))||'';
  for(const b of fr.split(/^===+ */m).slice(1)){const[h,...L]=b.split('\n');if(!/^(?:Nom|Verbe|Adjectif|Adverbe|Locution)/i.test(h)||/Forme/i.test(h))continue;for(const x of L.slice(1)){const d=x.trim();if(d.length>12&&!/\\|\bpluriel\b|^[«"“]|[»"”]\.?$|—|^\(Pronominal\)$/.test(d)&&/[.]$/.test(d))out.push({u:'https://fr.wiktionary.org/wiki/'+enc(w.trim().toLowerCase()),n:w,s:cap(d,420),pos:h.toLowerCase()})}}
  return out.slice(0,8)}
async function built(w){const L=await Words.define(w);return L.map(x=>({u:'https://wordnet.princeton.edu/#'+enc(x.word)+'-'+x.i,n:x.word,s:x.s[0].toUpperCase()+x.s.slice(1),syn:x.syn,pos:x.pos}))}
async function webster(w){const r=await get('https://www.dictionaryapi.com/api/v3/references/collegiate/json/'+enc(w)+'?key='+enc(key.get()),'Merriam-Webster');const t=await r?.text();let j;try{j=JSON.parse(t)}catch{throw'Merriam-Webster refused your key.'}
  return(j||[]).filter(e=>e?.shortdef&&e.meta?.id.split(':')[0].toLowerCase()===w.toLowerCase()).flatMap(e=>e.shortdef.map(d=>({u:SITES.mw.at(w),n:w,s:d[0].toUpperCase()+d.slice(1),pos:e.fl||''}))).slice(0,10)}
// one site, whatever its kind
const from=async(s,w,context)=>{const L=s.api?await search(s,w,context):await s.read(w);return L.map(h=>({...h,w:s.name,k:s.k}))};
// all of them at once. A site that fails is named and does not stop the others
async function all(sites,w,context){const R=sites.filter(reads),bad=[],L=await Promise.all(R.map(s=>from(s,w,context).catch(e=>{bad.push(typeof e==='string'?e:s.name+' did not answer.');return[]})));return{hits:L.flat(),bad}}
// text copied from any page: a short piece is the definition itself; a whole page is searched for the word
function paste(t,w){t=t.trim();const flat=x=>x.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');if(t.length<=420&&t.split(/\n+/).filter(x=>x.trim()).length<3)return[t.replace(/\s+/g,' ')];
  const f=flat(w),out=[],S=t.split(/\n+/).flatMap(l=>l.split(/(?<=[.!?])\s+(?=[\p{Lu}])/u)).map(x=>x.replace(/\s+/g,' ').trim()).filter(x=>x.length>20&&x.length<420);
  const re=new RegExp('^(?:(?:an?|the|une?|le|la|les)\\s+|l.)?(?:[\\w-]+\\s+){0,2}'+f.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'s?\\b[^.]{0,60}?\\b(?:is|are|means|refers to|est|sont|designe|:|-)');
  for(const x of S)if(re.test(flat(x)))out.push(x);if(!out.length)for(const x of S)if(flat(x).includes(f)&&/\b(?:is|are|means|refers to|est|sont|désigne)\b/i.test(x))out.push(x);return[...new Set(out)].slice(0,8)}
// "example.org", or a whole address, becomes a website of yours. The ones the app knows how to read or search get their short name
const KNOWN={'wikipedia.org':'en','en.wikipedia.org':'en','simple.wikipedia.org':'simple','fr.wikipedia.org':'fr','wiktionary.org':'wt','en.wiktionary.org':'wt','fr.wiktionary.org':'wf','merriam-webster.com':'mw','britannica.com':'eb','larousse.fr':'la'};
function add(t){const u=safe(t);if(!u)return null;const h=new URL(u).hostname.replace(/^www\./,'').replace(/^m\./,'').replace(/^([a-z]+)\.m\./,'$1.');if(KNOWN[h])return KNOWN[h];const p=Object.entries(SITES).find(([,s])=>s.host===h||s.home&&h===s.home+'.wikipedia.org');if(p)return p[0];const n=site(u);return{h,n:n===h?h:n}}
/* the English word for a French one, and the other way round. Only the words are sent, never the text they come from */
const DOM={maths:{fr:['mathématiques','algèbre','algèbre linéaire','analyse','topologie','probabilités','géométrie'],en:['mathematics','linear algebra','geometry','topology'],re:/math|algebra|geometr|set theory|topolog|calculus|analysis|statistic|probab|arithmetic|logic|number theory|graph theory/i,t:/math|alg[eè]br|analyse|topolog|probab|g[eé]om|arithm|ensembles|logique/i},
  physics:{fr:['physique','mécanique','électricité','optique','thermodynamique'],en:['physics','mechanics','electronics'],re:/physic|mechanic|electr|optic|thermo|acoustic|astronom/i,t:/physi|m[eé]cani|[eé]lectr|opti|thermo|onde/i},
  computing:{fr:['informatique','structure de données','programmation'],en:['computing','computer science','data structure'],re:/comput|program|software|internet|data|network/i,t:/informati|donn[eé]es|programm|comput|logiciel/i},
  chemistry:{fr:['chimie'],en:['chemistry'],re:/chem/i,t:/chimi/i}};
const up1=s=>s[0].toUpperCase()+s.slice(1),flat1=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
// "Field (mathematics)" gives "field"; "Bézout's identity" keeps its capital letter
function word(t,src){t=t.replace(/\s*\([^()]*\)$/,'').trim();const w=t.split(/[\s-]/)[0],names=(src.slice(1).match(/\p{Lu}\p{L}{2,}/gu)||[]).map(x=>flat1(x).slice(0,4));return/^\p{Lu}{2}/u.test(w)||/['’]s?$/.test(w)||names.some(n=>flat1(w).startsWith(n))||/^(?:Euclid|Gauss|Riemann|Cartes|Boole|Newton|Hamilton|Lagrang|Markov|Fourier|Laplac|Taylor|Hilbert|Banach|Cauchy|Lipschitz|Jacobi|Hess|Bernoulli|Poisson|Brown|Turing)/.test(w)?t:t[0].toLowerCase()+t.slice(1)}
async function links(T,from,to){const out=new Map;for(let i=0;i<T.length;i+=50){const r=await get(`https://${from}.wikipedia.org/w/api.php?`+new URLSearchParams({action:'query',prop:'langlinks|pageprops',lllang:to,lllimit:'max',ppprop:'disambiguation',redirects:1,titles:T.slice(i,i+50).join('|'),format:'json',formatversion:2,origin:'*'}),'Wikipedia'),q=(await r?.json())?.query;if(!q)continue;const move=new Map([...(q.normalized||[]),...(q.redirects||[])].map(x=>[x.from,x])),P=new Map((q.pages||[]).map(p=>[p.title,p]));
    for(const t of T.slice(i,i+50)){let k=t,part=false;for(let n=0;n<4&&move.has(k);n++){const m=move.get(k);part||=!!m.tofragment;k=m.to}const p=P.get(k),l=p?.langlinks?.[0]?.title;if(l&&!part&&p.pageprops?.disambiguation===undefined&&!/#/.test(l))out.set(t,{page:k,to:l})}}return out}
// words: the French words, dom: the subject. Gives a map: word → {en, sure, w: where it was found}. "sure" is only said when the subject is the right one
async function translate(words,dom,from='fr'){const to=from==='fr'?'en':'fr',D=DOM[dom],out=new Map,L=[...new Set(words.map(w=>w.trim()).filter(w=>w&&w.length<80&&!/[|#<>\[\]{}]/.test(w)))].slice(0,150),tagged=(w,g)=>`${up1(w)} (${g})`,W=from==='fr'?'Wikipédia':'Wikipedia';if(!L.length)return out;
  const use=(w,h,sure)=>{if(!out.has(w)||sure&&!out.get(w).sure)out.set(w,{en:word(h.to,w),sure,w:W})},ok=(w,h)=>!D||/\s/.test(w.trim())||D.t.test((/\(([^()]*)\)$/.exec(h.page)||[])[1]||'')||D.re.test((/\(([^()]*)\)$/.exec(h.to)||[])[1]||'');
  const A=await links([...L.map(up1),...(D?L.map(w=>tagged(w,D[from][0])):[])],from,to);for(const w of L){const t=D&&A.get(tagged(w,D[from][0])),p=A.get(up1(w));if(t)use(w,t,true);else if(p)use(w,p,ok(w,p))}
  let left=L.filter(w=>!out.get(w)?.sure);if(D&&left.length){const B=await links(left.flatMap(w=>D[from].slice(1).map(g=>tagged(w,g))),from,to).catch(()=>new Map);for(const w of left)for(const g of D[from].slice(1)){const h=B.get(tagged(w,g));if(h){use(w,h,true);break}}}
  // the English Wiktionary explains French words in one or two English words, with their subject
  if(from==='fr'){left=L.filter(w=>!out.get(w)?.sure&&w.split(/\s+/).length<4).slice(0,24);const one=async w=>{const r=await get('https://en.wiktionary.org/api/rest_v1/page/definition/'+enc(w.toLowerCase().replace(/ /g,'_')),'Wiktionary').catch(()=>null),j=r&&await r.json();const G=(j?.fr||[]).filter(e=>/noun|adjective|verb|phrase/i.test(e.partOfSpeech||'')).flatMap(e=>(e.definitions||[]).map(d=>plain(d.definition))).map(t=>{const m=/^\(([^()]*)\)\s*(.+)$/.exec(t);return{l:m?m[1]:'',t:(m?m[2]:t).split(/\s*[;,(:]/)[0].replace(/^(?:an?|the|to)\s+/i,'').replace(/\.$/,'').trim()}}).filter(x=>x.t&&x.t.split(/\s+/).length<5&&!/^(?:plural|feminine|masculine|alternative|inflection|obsolete)/i.test(x.t));
      const h=D&&G.find(x=>D.re.test(x.l)),a=G.length&&!G[0].l?G[0]:null;if(h)out.set(w,{en:h.t,sure:true,w:'Wiktionary'});else if(a&&!out.has(w))out.set(w,{en:a.t,sure:!dom&&new Set(G.map(x=>x.t)).size===1,w:'Wiktionary'})};
    for(let i=0;i<left.length;i+=6)await Promise.all(left.slice(i,i+6).map(one))}
  return out}
return{translate,article,parts,pasted,inApp,SITES,list,reads,key,all,paste,add,safe,site,title,first,core,search,plain}})();
