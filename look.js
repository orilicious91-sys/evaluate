// Definitions on other websites. Wikipedia lets any app read its pages, so its definitions show up here;
// the other sites are opened in a tab, and only the address you chose is kept.
const Look=(()=>{
const enc=encodeURIComponent,W=(h,name,label)=>({name,label,api:`https://${h}.wikipedia.org/w/api.php`,home:h});
const SITES={
  en:W('en','Wikipedia','Wikipedia EN'),
  simple:W('simple','Simple Wikipedia','Wikipedia easy EN'),
  fr:W('fr','Wikipédia','Wikipedia FR'),
  mw:{name:'Merriam-Webster',at:w=>'https://www.merriam-webster.com/dictionary/'+enc(w)},
  eb:{name:'Britannica',at:w=>'https://www.britannica.com/search?query='+enc(w),list:true}, // opens a list: you choose the page there
  la:{name:'Larousse',at:w=>'https://www.larousse.fr/dictionnaires/francais/'+enc(w.toLowerCase())},
  wt:{name:'Wiktionary',at:w=>'https://en.wiktionary.org/wiki/'+enc(w.toLowerCase())},
  other:{name:'Another site'}};
const HOSTS={'wikipedia.org':'Wikipedia','merriam-webster.com':'Merriam-Webster','britannica.com':'Britannica','larousse.fr':'Larousse','wiktionary.org':'Wiktionary'};
// only real web addresses can become a link
function safe(u){try{u=String(u||'').trim();if(!/^[a-z][\w+.-]*:/i.test(u))u='https://'+u;const x=new URL(u);return/^https?:$/.test(x.protocol)&&/\.[a-z]/i.test(x.hostname)&&!x.username?x.href:null}catch{return null}}
const site=u=>{const h=new URL(u).hostname.replace(/^www\./,'');if(h==='simple.wikipedia.org')return'Simple Wikipedia';for(const k in HOSTS)if(h===k||h.endsWith('.'+k))return HOSTS[k];return h};
const title=u=>{try{const p=decodeURIComponent(new URL(u).pathname).split('/').filter(x=>x&&!/^\d+$/.test(x)).pop()||'';return p.replace(/[_+-]+/g,' ').slice(0,60)}catch{return''}};
const cap=(s,n)=>s.length<=n?s:s.slice(0,n).replace(/\s+\S*$/,'')+'…';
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
  return(j.query?.pages||[]).sort((a,b)=>a.index-b.index).filter(x=>x.pageprops?.disambiguation===undefined&&x.extract&&safe(x.fullurl)).map(x=>({u:x.fullurl,n:x.title,s:first(x.extract)}))}
// the word alone, then the word with its context: the page of that exact name comes first, then those of the context
async function search(k,word,context){const api=SITES[k].api,[a,b]=await Promise.all([ask(api,word),context?ask(api,word+' '+context).catch(()=>[]):[]]);
  const same=x=>x.n.toLowerCase()===word.toLowerCase(),L=[...a.filter(same),...b,...a],seen=new Set;return L.filter(x=>!seen.has(x.u)&&seen.add(x.u)).slice(0,6)}
return{SITES,safe,site,title,first,core,search}})();
