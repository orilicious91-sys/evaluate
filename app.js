// The screens of Evaluate.
{
const $=s=>document.querySelector(s),V=$('#v');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const NS='evaluate:';
const LS={get(k){k=NS+k;try{return localStorage.getItem(k)}catch{return null}},set(k,v){k=NS+k;try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{}}};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0,pc=x=>Math.round(x*100);
const day=t=>new Date(t).toLocaleDateString(undefined,{day:'numeric',month:'short'});
const today=()=>{const d=new Date;return new Date(d.getFullYear(),d.getMonth(),d.getDate())};
const LBL={1:'Got it',.5:'Nearly',0:'Missing'},CL={1:'g',.5:'n',0:'m'};
const D={chapters:{},questions:{},results:{},exams:{},later:{},run:{},recipes:{},settings:{},terms:{},pages:{}};
let pg=null,db=null,ready=false,late=false,view='home',ch=LS.get('ch'),cur=null,res=null,edit=null,draft=null,busy='',gl={edit:null,a:'The velocity is zero at the top.',b:'The acceleration is zero at the top.',s:''},catEdit=null,offer=null,qr='',how=false,lk=null,rd=null;

/* ---------- saving and syncing ---------- */
const regloss=c=>{if(c==='terms'){Gloss.set(Object.entries(D.terms));Words.own(Object.values(D.terms).flatMap(t=>{const x=[t.def,...(t.more||[]).map(m=>m.def),...(t.facts||[])].filter(Boolean).join('. ');return x?[[t.name,x],...(t.syn||[]).filter(w=>!w.includes('*')).map(w=>[w,x])]:[]}))}};
const put=async(c,id,d)=>{D[c][id]=d;regloss(c);if(c==='questions')lb.own=null;if(!db)return;try{await db.doc(c+'/'+id).set(d)}catch(e){toast(e.code==='quota_exceeded'?'Storage is full, so this was not saved.':'Not saved. Check your connection, then try again.')}};
const del=async(c,id)=>{delete D[c][id];regloss(c);if(db)try{await db.doc(c+'/'+id).delete()}catch{toast('Could not delete that. Try again.')}};
let tt,back=null;const toast=(m,undo)=>{const t=$('#toast');t.textContent=m;if(undo){const b=document.createElement('button');b.dataset.a='undo';b.textContent='Undo';t.append(b)}t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,undo?9000:3500)};
// deletes one or many things, and can bring them all back
async function trash(L,what){L=L.filter(([c,id])=>D[c][id]);back=L.map(([c,id])=>[c,id,D[c][id]]);for(const[c,id]of L)await del(c,id);toast(what+' deleted.',true)}
const typing=()=>['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName);
async function connect(){
  db=BPA.db;
  const got=new Set,names=Object.keys(D);const tm=setTimeout(()=>{late=true;if(!ready)render()},10000);
  for(const c of names)db.collection(c).onSnapshot(s=>{D[c]=Object.fromEntries(s.docs.map(d=>[d.id,d.data()]));regloss(c);
    if(!s.metadata.fromCache)got.add(c);if(got.size===names.length||s.docs.length&&c==='questions')ready=true;
    if(got.size===names.length){clearTimeout(tm);late=false}
    if(['home','later','build','words'].includes(view)&&!gl.edit&&!gl.doc&&!pv&&!lk&&!edit&&!catEdit&&!draft&&!typing()&&!busy&&!V.querySelector('.arm'))render()},()=>{clearTimeout(tm);late=true;if(!ready)render()});
}

/* ---------- the meaning engine, kept on this device after the first load ---------- */
const FILES=[['vocab.json',700000],['words.bin',15152176],['layers.bin',21838848]];let eng=null,engMsg='';
const cache=BPA.files;
const say=m=>{engMsg=m;const s=$('#eng');if(s)s.textContent=m};
function loadEngine(){return eng||(eng=(async()=>{const tot=FILES.reduce((a,f)=>a+f[1],0);let done=0;const out=[];
  for(const[n]of FILES){let b=await cache.get(n+'1');
    if(!b){const r=await fetch(n);if(!r.ok)throw Error(n);const rd=r.body.getReader(),parts=[];for(;;){const{done:e,value}=await rd.read();if(e)break;parts.push(value);done+=value.length;say(`Fetching the meaning engine: ${Math.round(done/1e6)} of ${Math.round(tot/1e6)} MB, once per device.`)}
      b=await new Blob(parts).arrayBuffer();cache.set(n+'1',b)}
    out.push(b)}
  Engine.init(JSON.parse(new TextDecoder().decode(out[0])),out[2],out[1]);say('');return true})().catch(e=>{eng=null;say('The meaning engine could not load here.');throw e}))}
const memo=new Map;const emb=async t=>{if(!memo.has(t))memo.set(t,await Engine.embed(t));return memo.get(t)};
const lines=p=>[[p.k,...(p.say||[])],p.trap||[]];
const sig=q=>{let h=7;for(const c of JSON.stringify(q.pts.map(lines)))h=(h*31+c.charCodeAt(0))|0;return h};
const pack=L=>{const a=new Int8Array(L.length*384);L.forEach((v,i)=>v.forEach((x,k)=>a[i*384+k]=Math.max(-127,Math.min(127,Math.round(x*400)))));let s='';for(const b of new Uint8Array(a.buffer))s+=String.fromCharCode(b);return btoa(s)};
const unpack=s=>{const a=Int8Array.from(atob(s),c=>c.charCodeAt(0)),o=[];for(let i=0;i<a.length;i+=384){const v=Float32Array.from(a.subarray(i,i+384));let n=0;for(const x of v)n+=x*x;n=Math.sqrt(n);o.push(v.map(x=>x/n))}return o};
async function vectors(id){const q=D.questions[id];let L;
  if(q.vec&&q.vs===sig(q))L=unpack(q.vec);
  else{L=[];for(const t of q.pts.flatMap(p=>lines(p).flat()))L.push(await emb(t));D.questions[id]={...q,vec:pack(L),vs:sig(q)};await BPA.note('questions/'+id,D.questions[id])}
  let i=0;return q.pts.map(p=>{const[a,b]=lines(p);return{ok:L.slice(i,i+=a.length),no:L.slice(i,i+=b.length)}})}
const active=()=>D.recipes[D.settings.main?.recipe]||Lab.STD;
const needsModel=r=>r.src==='model';
async function phrases(id,r){const q=D.questions[id],k='q:'+id+':'+[r.src,r.layer,r.pool,r.dims,r.unit].join(),g=sig(q);let c=memo.get(k)||await cache.get(k);
  if(c?.g!==g){const L=[];for(const t of q.pts.flatMap(p=>lines(p).flat()))L.push(await Lab.vec(t,r));c={g,L};cache.set(k,c)}memo.set(k,c);
  let i=0;return q.pts.map(p=>{const[a,b]=lines(p);return{ok:c.L.slice(i,i+=a.length),no:c.L.slice(i,i+=b.length)}})}
// the glossary writes extra phrases for key points that have fewer than three of yours
const helped=(p,c)=>(p.say||[]).filter(Boolean).length<3?Gloss.grow(p.k,id=>defFor(D.terms[id],c)):{ok:[],no:[]};
async function withWords(id,r,P){const q=D.questions[id],G=q.pts.map(p=>helped(p,q.ch)),X=q.pts.map(asideOf),all=[...G.flatMap(g=>[...g.ok,...g.no]),...X.flat()],k='g:'+id+':'+(r.id==='std'?'std':[r.src,r.layer,r.pool,r.dims,r.unit].join()),g=JSON.stringify(all);
  let c=memo.get(k)||await cache.get(k);if(c?.g!==g){const L=[];for(const t of all)L.push(r.id==='std'?await emb(t):await Lab.vec(t,r));c={g,L};if(all.length)cache.set(k,c)}memo.set(k,c);
  let i=0;return q.pts.map((p,j)=>{const[a,b]=lines(p),T=L=>L.map(Gloss.find);return{must:p.must,T:Gloss.find(p.k),ok:[...P[j].ok,...c.L.slice(i,i+=G[j].ok.length)],okT:T([...a,...G[j].ok]),no:[...P[j].no,...c.L.slice(i,i+=G[j].no.length)],noT:T([...b,...G[j].no])}}).map((p,j)=>({...p,x:c.L.slice(i,i+=X[j].length)}))}
async function byMeaning(id,text){const q=D.questions[id];if(!text.trim())return q.pts.map(()=>({v:0,s:0,text:''}));const U=units(text),r=active();for(const u of U)u.T=Gloss.find(u.text);
  if(r.id==='std'){const P=await withWords(id,r,await vectors(id));for(const u of U)u.v=await emb(u.text);return withExtras(U,score(U,P,Engine.cos),q,emb,Engine.cos)}
  const P=await withWords(id,r,await phrases(id,r));for(const u of U)u.v=await Lab.vec(u.text,r);return withExtras(U,score(U,P,Lab.sim(r)),q,t=>Lab.vec(t,r),Lab.sim(r))}
// details beyond the key points and beyond the full answer
async function withExtras(U,R,q,vec,sim){R.aside=asideSaid(U,q);R.extra=[];const L=extras(U,R);if(!L.length)return R;const M=[];for(const u of units(q.m||''))M.push(await vec(u.text));
  for(const t of L){const v=await vec(t);if(!M.some(m=>sim(v,m)>=GOT))R.extra.push({t})}return R}

/* ---------- Claude as second examiner ---------- */
const second=()=>false;
const forClaude=r=>{const q=D.questions[r.id];return`You are a fair, exact examiner. Judge the meaning of my answer, not the wording. For each key point say: got it, nearly, or missing, and why in one short sentence. Then ask me one question that tests the same idea in a completely different domain.\n\nQuestion: ${q.q}\nKey points:\n${q.pts.map(p=>'- '+p.k).join('\n')}${q.pts.some(p=>asideOf(p).length)?`\nWorth knowing, but never required:\n${q.pts.flatMap(asideOf).map(t=>'- '+t).join('\n')}`:''}\nMy answer: ${r.text}${r.extra?.length?`\n\nI also wrote these details, beyond the key points. For each one, say if it is true, and correct it if it is not:\n${r.extra.map(x=>'- '+x.t).join('\n')}`:''}`};
const courseAsk=`Below is part of my course. Find every idea I must understand and write open questions for them (4 to 12, no multiple choice), covering the whole text. Prefer "why" and "what happens if" over definitions, and make the last one apply the idea to a completely different domain. Write in the language of the text. For each: "q" the question, "t" a short topic name, "m" a correct full answer of 2 to 4 sentences, "pts" 1 to 4 key points; each has "k" (the idea, short, with only what a right answer needs), "ctx" (empty, or one line: when or where this applies), "add" (0 to 2 further facts worth knowing but not needed for a right answer), "say" (4 short everyday ways a student might say it, at least one in French and one in English), "trap" (1 to 2 short wrong statements students often make about it), "must" (usually empty; one word taken from "k" when another point of the same question is so close that only this word tells them apart).
Then list the 5 to 25 technical words of this text for my glossary. For each: "name", "def" (its meaning in one simple sentence), "syn" (words that mean the same, in French and English; end a word with * to accept every ending), "ex" (one short natural sentence that uses the word in the context of this text), "not" (names of other words in your list that students mix up with it).
Reply with only this JSON: {"questions":[{"q":"","t":"","m":"","pts":[{"k":"","ctx":[""],"add":[""],"say":[""],"trap":[""],"must":[""]}]}],"words":[{"name":"","def":"","syn":[""],"ex":"","not":[""]}]}

My course:
`;
const copy=async t=>{try{await navigator.clipboard.writeText(t);return true}catch{toast('Copying was blocked by the browser.')}};
// the examiner without AI: ideas, dictionaries, your glossary and your own decisions
const byWords=()=>D.settings.main?.by!=='close';
const asRow=r=>({...r,s:null});
async function markWords(it,G){const q=D.questions[it.id];if(!it.text.trim())return{...it,by:'words',extra:[],aside:[],p:q.pts.map(()=>({v:0,st:'none',s:null,said:'',sure:true}))};
  const M=Ideas.mark(q,it.text),A=Ideas.answer(it.text),R=Reason.mark(q,it.text,G?.src||[]),r={...it,by:'words',G,p:R.map(asRow),aside:q.pts.flatMap(asideOf).filter(t=>Ideas.says(t,A)),extra:Ideas.beyond(q,A,M).map(t=>({t}))};
  const main=R[0].x&&R[0].v>0?plain(Ideas.sents(it.text)[0]||''):null;r.extra=r.extra.filter(x=>plain(x.t)!==main&&!q.pts.flatMap(asideOf).some(t=>r.aside.includes(t)&&Ideas.says(t,Ideas.answer(x.t))));
  if(G)for(const x of r.extra){const b=Reason.backs(x.t,G.src,G.w);if(b)x.ok={t:b.t,w:b.w}}return r}
// one key point again, after you changed what it accepts
const markPoint=(r,i,keep)=>{const q=D.questions[r.id];r.p[i]={...asRow(Reason.mark(q,r.text,r.G?.src||[])[i]),...(keep||{})}};

/* ---------- doors: every place where a word is explained ---------- */
const sameWord=(a,b)=>{const x=plain(a||''),y=plain(b||'');if(!x||!y)return false;if(x===y||x+'s'===y||y+'s'===x)return true;const k=Gloss.byName(a);return!!k&&k===Gloss.byName(b)};
// the parts of pages you kept for a word, where they apply
const keptFor=(w,c)=>Object.entries(D.pages).filter(([,p])=>sameWord(p.word,w)&&(c===undefined||!D.chapters[p.x]||chain(c).includes(p.x))).map(([id,p])=>({...p,id,parts:p.parts||[]}));
const inTime=(p,n)=>Promise.race([p,new Promise((_,j)=>setTimeout(()=>j(n+' took too long.'),9000))]);
const MONTH=30*864e5,fresh=h=>h?.at>Date.now()-MONTH;
// Wikipedia has many pages with nearly the same name: the one whose opening says most of the key point is the right one
async function bestPage(s,w,c,k){const ctx=D.chapters[c]?.name||'',key='page:'+[s.k,plain(w),plain(ctx)].join(':'),h=await cache.get(key);if(fresh(h))return h.p;
  const I=Ideas.ideas(k,{}),W=w.toLowerCase(),f=x=>{const n=x.n.toLowerCase();return(Ideas.test(I,Ideas.answer(x.i.slice(0,1500)),{}).W?.share||0)+(n===W?.15:n.startsWith(W+' (')?.1:n.includes(W)?0:-.15)};
  const b=(await Look.search(s,w,ctx)).map(x=>[f(x),x]).sort((m,n)=>n[0]-m[0])[0];if(!b||b[0]<.25)return null;const p=await article(b[1].u);cache.set(key,{at:Date.now(),p});return p}
// a whole page, kept a month on this device so that it is not asked twice
async function article(u){const key='art:'+u,h=await cache.get(key);if(fresh(h))return h.p;const p=await Look.article(u);cache.set(key,{at:Date.now(),p});return p}
// for "What is a server?": the definitions of the word, wherever you allow the app to read. Only the word leaves this device
async function doors(q){const w=Ideas.topic(q.q);if(!w||q.pts.length!==1)return null;const c=q.ch,k=q.pts[0].k,S=sitesFor(c),src=[],L=[],bad=[],t=D.terms[Gloss.byName(w)],T=[w,...(t?.syn||[]).filter(x=>!x.includes('*'))].map(x=>x.toLowerCase()),about=x=>T.some(y=>x.toLowerCase().includes(y));
  const kept=keptFor(w,c),R=await Promise.all(S.map(async s=>{try{if(s.api)return[s,await inTime(bestPage(s,w,c,k),s.name)];if(s.read&&s.k!=='wn'&&Look.reads(s))return[s,null,await inTime(defsOf(w,c,[s]),s.name)]}catch(e){bad.push(typeof e==='string'?e:s.name+' did not answer.');if(typeof e!=='string')console.warn(e)}return[s]}));
  const def=t&&defFor(t,c);if(def){src.push({t:def,w:'your glossary',n:1});L.push({s:def,w:'your glossary'})}for(const f of t?.facts||[])src.push({t:f,w:'your glossary',n:0});
  let big=1.5;const page=(secs,s,o,main)=>{const A=secs.flatMap(x=>x.p).flatMap(Ideas.sents);if(s)src.push({t:s,w:o.w,u:o.u,n:main?big:0});if(s&&main)big=1;src.push(...A.filter(x=>x!==s&&about(x)).slice(0,140).map(x=>({t:x,w:o.w,u:o.u,n:0})))};
  for(const[s,p]of R)if(p){const one=Ideas.sents(p.secs[0]?.p[0]||'')[0];page(p.secs,one,{w:s.name,u:p.u},true);L.push({w:s.name,n:p.n,u:p.u,s:p.secs[0]?.p[0]||''})}
  for(const p of kept){const secs=p.parts,txt=secs.flatMap(x=>x.p).join('\n'),one=Look.paste(txt,w)[0],again=L.some(d=>d.u&&d.u===p.u);page(secs,one,{w:p.w,u:p.u},!again);if(!again&&txt)L.push({w:p.w,n:p.n,u:p.u,s:one||secs[0].p[0]})}
  const I=Ideas.ideas(k,{}),near=x=>Ideas.test(I,Ideas.answer(x),{}).W?.share||0;
  for(const[s,,H]of R)if(H){const G=H.map(d=>[near(d.t),d]).filter(x=>x[0]>=.3).sort((a,b)=>b[0]-a[0]).slice(0,5);src.push(...G.map(x=>({t:x[1].t,w:s.name,u:x[1].u,n:0})));if(G[0])L.push({w:s.name,u:G[0][1].u,s:G[0][1].t})}
  if(S.some(s=>s.k==='wn')){const A=Ideas.answer(k+'. '+(src.find(x=>x.n)?.t||'')),G=(await Words.define(w).catch(()=>[])).filter(x=>x.pos==='n').map(x=>[Ideas.test(Ideas.ideas(x.s),A,{}),x]).filter(x=>x[0].W?.hit.length>1).sort((a,b)=>b[0].W.share-a[0].W.share)[0];if(G){src.push({t:G[1].s,w:'WordNet',n:1});L.push({w:'WordNet',s:G[1].s[0].toUpperCase()+G[1].s.slice(1)})}}
  return{w,src,L,bad}}
const defsOf=async(w,c,S)=>{const k='d:'+w.toLowerCase()+':'+S.map(s=>s.k).join(),h=await cache.get(k);if(fresh(h))return h.L;const{hits,bad}=await Look.all(S,w,D.chapters[c]?.name),L=hits.map(x=>({t:x.s,w:x.w,u:x.u}));if(bad.length)throw bad[0];cache.set(k,{at:Date.now(),L});return L};
const eachOf=async(L,n,f)=>{const out=[];let i=0;await Promise.all(Array.from({length:n},async()=>{while(i<L.length){const j=i++;out[j]=await f(L[j],j)}}));return out};
async function grade(items,step){ // words and dictionaries first; closeness of meaning when you chose an embedding. Returns rows
  let rows=null,err=false,note='';
  if(byWords())try{rows=[];step?.('Opening the dictionaries.');await Promise.all([Words.load(),Reason.load()]);let n=0;
    const G=await eachOf(items,4,async it=>{const q=D.questions[it.id],w=it.text.trim()&&q.pts.length===1&&Ideas.topic(q.q);if(w)step?.(items.length>1?`Reading your websites, ${++n} so far.`:`Reading what your websites say about “${w}”.`);return w?doors(q).catch(e=>{console.warn(e);return null}):null});
    for(const[i,it]of items.entries()){step?.(items.length>1?`Marking answer ${i+1} of ${items.length}.`:'Comparing your answer with the definitions.');rows.push(await markWords(it,G[i]));if(items.length>1)await new Promise(r=>setTimeout(r))}return{rows,note,err}}
    catch(e){console.error(e);rows=null;return{rows:items.map(it=>({...it,by:'words',extra:[],aside:[],p:D.questions[it.id].pts.map(()=>({v:null,st:'ask',s:null,said:'',lone:[]}))})),note:'The dictionaries could not be opened, so no mark could be given. Decide yourself, or try again when you are online',err}}
  try{if(needsModel(active()))await loadEngine();rows=[];for(const[i,it]of items.entries()){step?.(`Comparing meanings, answer ${i+1} of ${items.length}.`);const s=await byMeaning(it.id,it.text);rows.push({...it,extra:s.extra||[],aside:s.aside||[],p:s.map(x=>({v:x.v,s:Math.min(1,x.s),said:x.text,warn:x.warn||'',mix:x.mix||null,need:x.need||null}))})}}
  catch(e){console.error(e);err=true;rows=items.map(it=>({...it,p:D.questions[it.id].pts.map(()=>({v:0,s:null,said:'',warn:''}))}))}
  step?.('',rows);
  if(err)note='The meaning engine could not load here. Compare with the model answer and mark each point yourself.';
  return{rows,note,err}}
const saveRow=r=>{const o=D.results[r.id],p=mean(r.p.map(x=>x.v)),same=o&&o.at===r.at;return put('results',r.id,{ch:D.questions[r.id].ch,v:D.questions[r.id].pts.map((_,i)=>r.p[i]?.v??null),text:r.text.slice(0,6000),at:r.at,hist:[...(o?.hist||[]).slice(same?0:-29,same?-1:undefined),{at:r.at,p}]})};

/* ---------- numbers ---------- */
const chs=()=>Object.entries(D.chapters).sort((a,b)=>(a[1].n||0)-(b[1].n||0));
const kids=c=>chs().filter(([,x])=>(D.chapters[x.parent]?x.parent:null)===c).map(x=>x[0]);
const chain=c=>{const L=[];while(D.chapters[c]&&!L.includes(c)){L.unshift(c);c=D.chapters[c].parent}return L};
const under=(c,L=[])=>{if(!L.includes(c)){L.push(c);kids(c).forEach(k=>under(k,L))}return L};
const pathOf=(c,from)=>{const L=chain(c),i=L.indexOf(from);return L.slice(i<0?0:i+1).map(x=>D.chapters[x].name).join(' › ')};
const qsIn=c=>Object.entries(D.questions).filter(([,q])=>q.ch===c).sort((a,b)=>(a[1].n||0)-(b[1].n||0)).map(x=>x[0]);
const qsOf=c=>under(c).flatMap(qsIn);
const tree=(skip,c=null,d=0)=>kids(c).filter(k=>!skip||!skip.includes(k)).flatMap(k=>[[k,d],...tree(skip,k,d+1)]);
const opts=(sel,skip)=>tree(skip).map(([id,d])=>`<option value="${id}" ${id===sel?'selected':''}>${'\u00a0\u00a0\u00a0'.repeat(d)}${esc(D.chapters[id].name)}</option>`).join('');
const vOf=id=>{const r=D.results[id],q=D.questions[id];return r&&r.v.length===q.pts.length?r.v:null};
const known=c=>mean(qsOf(c).map(id=>mean((vOf(id)||[0]).filter(x=>x!=null))));
const exs=c=>Object.entries(D.exams).map(([id,e])=>({...e,id})).filter(e=>e.ch===c).sort((a,b)=>a.at-b.at);
const weakest=(c,not)=>qsOf(c).filter(i=>i!==not).sort((a,b)=>{const f=i=>vOf(i)?1+mean(vOf(i)):0;return f(a)-f(b)||(D.results[a]?.at||0)-(D.results[b]?.at||0)})[0];
const dots=(v,n)=>`<span class="dots" role="img" aria-label="${v?v.filter(x=>x===1).length+' of '+n+' key points':'not tried yet, '+n+' key points'}">${Array.from({length:n},(_,i)=>`<i class="${v?CL[v[i]]||'':''}"></i>`).join('')}</span>`;

/* ---------- screens ---------- */
const LOGO=$('nav .brand svg').outerHTML;
const NAV=[['home','Exam'],['build','Questions'],['words','Glossary'],['lab','Embeddings'],['later','Later'],['sync','Sync']];
function render(){
  if(!D.chapters[ch])ch=kids(null)[0]||null;
  $('#nav').innerHTML=NAV.map(([k,n])=>`<button data-a="go" data-k="${k}" aria-current="${view===k||(k==='home'&&['ask','exam','done'].includes(view==='read'?rd?.from.view:view)||view==='read'&&rd?.from.view===k)}">${n}${k==='later'&&Object.values(D.later).some(x=>!x.done)?` (${Object.values(D.later).filter(x=>!x.done).length})`:''}</button>`).join('');
  V.innerHTML=({home,ask,exam,done,build,later,sync,lab,words,read})[view]();if(view==='lab')drawLab();if(view==='words')tryWords();$('#nav [aria-current=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
  const a=$('#ans');if(a&&view==='ask')a.value=LS.get('d-'+cur)||'';if(a&&view==='exam')a.value=D.run.current?.a[D.run.current.i]||'';
}
const chip=k=>`<button data-a="ch" data-k="${k}" aria-pressed="${chain(ch).includes(k)}">${esc(D.chapters[k].name)}</button>`;
const pick=()=>[null,...chain(ch)].map((c,i)=>{const L=kids(c);return L.length&&(i||L.length>1||ch!==L[0])?`<div class="chips${i?' sub':''}" role="group" aria-label="${i?'Subcategories of '+esc(D.chapters[c].name):'Categories'}">${L.map(chip).join('')}</div>`:''}).join('');
const grouped=row=>under(ch).map(c=>{const L=qsIn(c);return L.length?`${c===ch?(under(ch).length>1?'<h3>Not in a subcategory</h3>':''):`<h3>${esc(pathOf(c,ch))}</h3>`}<ul class="qs" style="margin:0">${L.map(row).join('')}</ul>`:''}).join('');
const alone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone;
const dl=()=>alone()?'':`<button class="soft" data-a="install">Download the app</button>`;
const UA=navigator.userAgent;
const steps=()=>/iPhone|iPad/.test(UA)?'On this device, only Safari can do it: tap the Share button, then Add to Home Screen.':/Firefox/.test(UA)?'Firefox cannot install this app. Open this address in Chrome or Edge and press the button there.':/Android/.test(UA)?'Open the browser’s menu (the three dots), then tap Install app or Add to Home screen.':/Edg\//.test(UA)?'Open the menu (the three dots), then More tools, Apps, and Install this site as an app.':'Open the menu (the three dots), then Cast, save, and share, and Install page as app.';
const howTo=()=>!how?'':`<div class="sheet"><h2>${how==='wait'?'Getting ready':how==='ready'?'Ready':'Download the app'}</h2><p style="margin-top:8px">${how==='wait'?'Your browser allows this only after you have spent 30 seconds in the app. The button appears here by itself, in <b id="secs">30</b> seconds at most.':how==='ready'?'Press the button, then confirm in the window that opens.':'Your browser did not open its install window. The app may already be installed: look for Evaluate among your apps. If it is not there, install it from the browser. '+steps()}</p><div class="row" style="margin-top:12px">${how==='ready'?'<button class="go" data-a="install">Install now</button>':''}<button class="soft" data-a="howOff">Close</button></div></div>`;
const showHow=x=>{how=x;clearInterval(showHow.t);if(['home','sync'].includes(view)){render();scrollTo(0,0)}
  if(x==='wait'){let n=30;showHow.t=setInterval(()=>{const e=$('#secs');if(e)e.textContent=Math.max(0,--n);if(n<=0)showHow('steps')},1000)}};

// where you are: Exam, then each page down to this one
const crumbs=(c,all)=>`<div class="crumbs" role="navigation" aria-label="Path"><button data-a="pg" data-k="">Exam</button>${chain(c).map((k,i,L)=>`<span aria-hidden="true">›</span>${all||i<L.length-1?`<button data-a="pg" data-k="${k}">${esc(D.chapters[k].name)}</button>`:`<span>${esc(D.chapters[k].name)}</span>`}`).join('')}</div>`;
const PAGE='<svg class="pi" viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 2.5h7l4 4v11h-11z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M7.5 7.5v7" stroke="currentColor" stroke-width="1.5"/></svg>';
const daysTo=c=>D.chapters[c].exam?Math.round((new Date(D.chapters[c].exam+'T00:00')-today())/864e5):null,sayDays=n=>n===0?'Today':n+(n===1?' day left':' days left');
const plural=(n,w)=>`${n} ${w}${n===1?'':'s'}`;
const pages=L=>`<ul class="qs pages">${L.map(k=>{const Q=qsOf(k),sub=kids(k).length,h=pc(known(k)),d=daysTo(k);return`<li><button data-a="pg" data-k="${k}">${PAGE}<span><b>${esc(D.chapters[k].name)}</b><span class="hint">${[sub?plural(sub,'page'):'',Q.length?plural(Q.length,'question'):'Nothing yet',d!=null&&d>=0?'exam: '+sayDays(d).toLowerCase():''].filter(Boolean).join(', ')}</span></span><span class="held"><span class="meter"><i style="width:${h}%"></i></span>${h}%</span></button></li>`}).join('')}</ul>`;
const newPage=()=>`<details><summary>${pg?'Add a page inside this one':'Add a page'}</summary><div class="row"><input id="newch" aria-label="Name of the new page" placeholder="${pg?'A more precise subject':'New subject, for example Thermodynamics'}" style="flex:1 1 200px;width:auto"><button class="go" data-a="pgAdd">Add</button></div></details>`;
function home(){
  if(pg&&!D.chapters[pg])pg=null;
  const top=x=>`<div class="band"><div class="in head"><div class="top"><span class="brand">${LOGO}<b>Evaluate</b></span>${pg?'':dl()}</div>${how?howTo():''}${late?'<p>This may be out of date: your saved work cannot be reached right now.</p>':''}${x}</div></div>`;
  const run=D.run.current,going=run&&run.q.every(i=>D.questions[i]),cont=`<button class="go" data-a="resume">Continue your exam (${(run?.i||0)+1} of ${run?.q.length})</button><button class="line" data-a="drop">Drop it</button>`;
  if(!pg){const L=kids(null);
    return top(`<h1>Exam</h1><p class="hint">${L.length?'Open a page to practise it, or to go to a more precise subject.':ready?'No pages yet. Add your first subject below.':late?'Your pages cannot be reached yet. Reload the page.':'Opening your pages…'}</p>${going?`<div class="row">${cont}</div>`:''}`)+`<div class="band"><div class="in stack" style="padding-top:8px"><section class="sheet">${L.length?pages(L):''}${ready?newPage():''}</section></div></div>`}
  const c=D.chapters[pg],K=kids(pg),Q=qsOf(pg),own=qsIn(pg),E=exs(pg),best=Math.max(0,...E.map(e=>e.pct)),held=pc(known(pg)),left=daysTo(pg);
  return top(`${crumbs(pg)}<h1>${esc(c.name)}</h1>
<dl class="props"><div><dt>Held</dt><dd><span class="meter"><i style="width:${held}%"></i></span>${held}%</dd></div>
<div><dt>Best exam</dt><dd>${E.length?`${best}%, the one to beat`:'None yet'}</dd></div>
<div><dt><label for="date">Exam day</label></dt><dd><input type="date" id="date" value="${esc(c.exam||'')}">${left==null?'':`<span>${left<0?'Passed':sayDays(left)}</span>`}</dd></div></dl>
<div class="row">${going?cont:Q.length?`<button class="go" data-a="next">Practise one question</button><button class="line" data-a="start" data-k="5">Quick exam, ${plural(Math.min(5,Q.length),'question')}</button>${Q.length>5?`<button class="line" data-a="start" data-k="99">Full exam, all ${Q.length}</button>`:''}`:'<button class="go" data-a="pgNew" data-k="">Write a question</button>'}</div>`)+`
<div class="band"><div class="in stack">${K.length?`<section class="sheet"><h2>Pages</h2>${pages(K)}${newPage()}</section>`:''}
${own.length?`<section class="sheet"><h2>Questions</h2><p class="hint">One circle for each key point: full when you said it, half when you nearly did, red when it was missing.</p><ul class="qs">${own.map(i=>`<li><button data-a="ask" data-k="${i}"><span>${esc(D.questions[i].q)}</span>${dots(vOf(i),D.questions[i].pts.length)}</button></li>`).join('')}</ul>${K.length?'':newPage()}</section>`:''}
${E.length?`<section class="sheet"><h2>You against your past self</h2><div class="hist">${E.slice(-12).map(e=>`<div class="${e.pct===best?'best':''}"><span>${day(e.at)}, ${e.rows.length} q.</span><u><i style="width:${e.pct}%"></i></u><b>${e.pct}%</b><button data-a="delx" data-k="${e.id}" aria-label="Delete the exam of ${day(e.at)}">Delete</button></div>`).join('')}</div></section>`:''}
${K.length||own.length?'':`<section class="sheet">${newPage()}</section>`}</div></div>`}
const park=()=>`<details><summary>A question is pulling you away? Park it</summary><p class="hint">Write it down, keep going, and climb that wall another day.</p><div class="row" style="margin-top:8px"><input id="park" aria-label="Question to park" placeholder="What does… really mean?" style="flex:1 1 220px;width:auto"><button class="soft" data-a="park">Park it</button></div></details>`;
const opt=()=>`<p class="status" id="eng" role="status">${esc(engMsg)}</p>`;
const shell=h=>`<div class="band"><div class="in stack shell"><section class="sheet">${h}</section></div></div>`;
function ask(){const q=D.questions[cur];if(!q){view='home';return home()}
  return shell(`${crumbs(q.ch,true)}<h2 class="ask">${esc(q.q)}</h2>
<textarea id="ans" class="page" rows="8" aria-label="Your answer" placeholder="${q.pts.length} key points to find. Your own words, English or French." ${res?'readonly':''}></textarea>
${res?result(res.rows[0],0)+`<div class="row"><button class="go" data-a="next">Next question</button><button class="soft" data-a="again">Try this one again</button>${res.rows[0].text.trim()?'<button class="soft" data-a="cpAns">Copy for Claude to double-check</button><button class="soft" data-a="seeMap">See it on the meaning map</button>':''}</div>`:
`<div class="row" style="margin-top:14px"><button class="go" data-a="grade">Grade my answer</button><button class="soft" data-a="giveup">I don’t know, show me</button></div>${opt()}`}${park()}`)}
// how the examiner read a word that is not the one of the key point
const WHY={same:'',means:'means the same','a kind of':'is one kind of it','more general':'is a wider word',glossary:'is in your glossary',yours:'you accepted it',fact:'does the same job here',near:'is close to it',list:'one of the list is nearly enough'};
const readAs=p=>{const L=(p.W?.hit||[]).filter(x=>WHY[x.b.r]&&x.w.f!==x.d.f);return L.length?`<p class="read">${L.map(x=>`“${esc(x.w.t)}” for ${esc(x.d.t.toLowerCase())} <small>${WHY[x.b.r]}</small>`).join(', ')}</p>`:''};
const REASON={not:x=>`There is a “not” near “${esc(x.w?.t||x.t)}”.`,no:x=>`The definition says that it does not do this, and you wrote “${esc(x.t)}”.`,opposite:x=>`You wrote “${esc(x.opp.t)}”, the opposite of ${esc(x.d.t.toLowerCase())}.`,twin:x=>`You wrote “${esc(x.twin.t)}”, which must not be mixed up with ${esc(x.d.t.toLowerCase())}.`,anti:y=>`“${esc(y.t)}” is in the same sentence, and it is the opposite of a word of this point.`,rival:y=>`“${esc(y.t)}” is in the same sentence, so I am not sure which one you mean.`,swap:()=>'The roles look the other way round: who does it to whom?',loose:L=>L.map(x=>`I took “${esc(x.w.t)}” for ${esc(x.d.t.toLowerCase())}.`).join(' '),
  kind:(g,o)=>`You say it is a kind of “${esc(g.t.toLowerCase())}”. The definitions say “${esc(o.t.toLowerCase())}”.`,other:x=>`“${esc(x.t)}” is in none of the definitions, and I cannot link it to them.`};
const andList=L=>L.length<2?L.join(''):L.slice(0,-1).join(', ')+' and '+L.at(-1);
// the reasons of a mark, in plain words
function because(r,p){const q=D.questions[r.id],x=p.x,w=esc(r.G?.w||'');if(p.trap)return`<p>You marked “${esc(p.trap)}” as wrong for this point.</p>`;
  if(!x)return(p.v>0?readAs(p):'')+(p.v<1||!p.sure?(p.why||[]).map(([k,y,z])=>`<p>${REASON[k]?.(y,z)||''}</p>`).join('')+(p.W?.miss.filter(y=>!y.d.off).length?`<p>Not found: ${p.W.miss.filter(y=>!y.d.off).map(y=>`<b>${esc(y.d.t)}</b>`).join(', ')}</p>`:''):'');
  const H=[],R=x.rule;if(x.wrong==='roles'){const v=x.why.find(y=>y[0]==='roles')[1];H.push(`<p>The roles are turned round. ${x.pol>0?`${w?'The '+w:'It'} is the one that gives, and`:`${w?'The '+w:'It'} is the one that asks, and`} your sentence says the opposite with “${esc(v.v.t)}”.</p>`)}
  const pair=({v,o})=>{const[m,n]=v.i<=o.i?[v,o]:[o,v];return esc(m.t+(n.i-m.i>2?' … ':' ')+n.t)};if(R&&!x.wrong)H.push(`<p>“${pair(R.mine)}” is another way to say “${pair(R.theirs)}”.</p>`);
  const exact=new Set(x.got.filter(g=>g.r==='same').map(g=>g.x)),L=[...new Map(x.got.filter(g=>g.x&&!exact.has(g.x)&&g.r!=='rule'&&g.r!=='same'&&Words.flat(g.x.t)!==Words.flat(g.cl.name)).map(g=>[g.x.t.toLowerCase()+'>'+g.cl.name.toLowerCase(),g])).values()];
  if(L.length&&!x.wrong)H.push(...L.slice(0,5).map(g=>`<p>I took “${esc(g.x.t)}” for ${esc(g.cl.name.toLowerCase())}<small>${g.r==='link'?`, because the meaning of “${esc(g.l.by)}” speaks of “${esc(g.l.w)}”`:WHY[g.r]?', it '+WHY[g.r].replace(/^you accepted it$/,'is a word you accepted').replace(/^one of the list.*$/,'is one of a list'):''}</small></p>`));
  if(x.page&&p.v===1)H.push(`<p>${esc(x.page.s.w)} says it too:</p><q>${esc(x.page.s.t)}</q>`);
  for(const[k,y,z]of x.why)if(REASON[k]&&k!=='all'&&(p.v<1||k==='not'))H.push(`<p>${REASON[k](y,z)}</p>`);
  if(x.miss.length&&!x.wrong&&p.v<1)H.push(`<p>Not found in your answer:</p><ul class="notsaid">${x.miss.slice(0,6).map(m=>`<li><b>${esc(m.cl.name)}</b> <small>said by ${andList([...m.cl.src].map(esc))}</small></li>`).join('')}</ul>`);
  if(!x.got.length&&p.v===0&&!H.length)H.push('<p>None of the ideas of this definition are in your answer.</p>');return H.join('')}
function decide(r,i,n){const p=r.p[i],G=r.G,a=`data-n="${n}" data-i="${i}"`,m=p.x?p.x.miss.map(y=>({t:y.cl.name,f:[...new Set(y.cl.m.map(z=>z.f))].join('|')})):(p.W?.miss||[]).filter(x=>!x.d.off).map(x=>({t:x.d.t,f:x.d.f}));
  return`<details class="check" data-ck="${n}.${i}" ${p.open||p.v==null?'open':''}><summary>Check it yourself</summary><div class="decide">
${G?.L.length?`<b>What the definitions say</b>${G.L.map(d=>`<div class="door"><p>${esc(d.s)}</p><p class="hint">${d.u&&Look.safe(d.u)?out(d.u,esc(d.w+(d.n&&d.n!==d.w?': '+d.n:''))+' ↗'):esc(d.w[0].toUpperCase()+d.w.slice(1))}</p></div>`).join('')}`:''}${(G?.bad||[]).map(b=>`<p class="hint">${esc(b)}</p>`).join('')}
${G?`<div><button class="soft" data-a="rdOpen" data-w="${esc(G.w)}" data-c="${D.questions[r.id].ch}">Read the whole pages, and keep parts</button></div>`:''}
${m.length?`<b>${m.length>1?'Ideas':'The idea'} I did not find</b>${m.map(x=>`<div class="miss"><span>${esc(x.t)}</span><div class="must"><button data-a="iOff" ${a} data-f="${esc(x.f)}">not needed</button>${(p.lone||[]).slice(0,6).map(y=>`<button data-a="iEq" ${a} data-f="${esc(x.f)}" data-w="${esc(y.f)}">said by “${esc(y.t)}”</button>`).join('')}</div></div>`).join('')}`:''}
<b>Is the mark wrong?</b><div class="row">${p.v===1?'':`<button class="go" data-a="iYes" ${a}>My answer is right</button>`}${p.v===.5?'':`<button class="soft" data-a="iHalf" ${a}>Half right</button>`}${p.v===0?'':`<button class="soft" data-a="iNo" ${a}>It is wrong</button>`}</div></div></details>`}
const markedBy=r=>r.G?`marked with your key point${r.G.L.length?', '+andList([...new Set(r.G.L.map(d=>esc(d.w)))]):''}`:'marked with words and dictionaries';
// a point marked by the program: the mark, its reasons, then your turn to check
function pointRow(r,p,i,n){const q=D.questions[r.id],said=r.text.trim(),why=said?because(r,p):'';
  return`<li class="${p.v==null?'q':CL[p.v]}"><span class="kp">${esc(q.pts[i].k)}</span> <span class="st">${p.v==null?'Yours to decide':(p.x?.wrong||p.st==='opposite'||p.st==='swap')&&p.v===0?'Not right':LBL[p.v]}</span>${p.you?'<p class="hint">You decided this one.</p>':''}${said&&p.said&&p.v>0&&r.p.length>1?`<q>${esc(p.said)}</q>`:''}${why&&!p.you?`<div class="why">${why}</div>`:''}${said&&!p.sure&&p.v!=null&&!p.you?'<p class="unsure">I am not sure of this one. Check it below.</p>':''}${said&&!res.wait?decide(r,i,n):''}${p.v!==1&&!res.wait&&r.p.length>1?`<button data-a="notKey" data-n="${n}" data-i="${i}">Not a key point. Keep it as additional information</button>`:''}</li>`}
function result(r,n){const q=D.questions[r.id],got=r.p.reduce((a,x)=>a+(r.by||x.v===1?x.v||0:0),0),wait=r.p.filter(x=>x.v==null).length;
  return`<p class="big" style="margin-top:18px">${wait&&!got?`${wait} to decide`:`${got} of ${r.p.length}`}</p><p class="hint">${wait&&!got?`out of ${plural(r.p.length,'key point')}`:'key points said'}${r.aside?.length?`, plus ${plural(r.aside.length,'extra')}`:''}, ${r.by?markedBy(r):`compared by closeness with ${esc(active().name)}`}${res.wait?'. '+esc(res.wait):res.note?'. '+esc(res.note):''}</p>${wait&&!res.wait?`<p class="todo"><b>${wait>1?wait+' points are':'1 point is'} yours to decide.</b></p>`:''}
<ul class="pts">${r.p.map((p,i)=>r.by?pointRow(r,p,i,n):`<li class="${p.v==null?'q':CL[p.v]}"><span class="kp">${esc(q.pts[i].k)}</span> <span class="st">${p.v==null?'Yours to decide':p.st==='opposite'||p.st==='swap'?'Not right':LBL[p.v]}</span>${p.said&&(p.s==null||p.s>=.35)&&!p.near&&!p.web&&(!r.by||p.v!==0||p.st!=='none')?`<q>${esc(p.said)}</q>`:''}${r.by&&p.v!==0&&!p.near&&!p.web?readAs(p):''}${p.trap?`<p class="warn">Careful: “${esc(p.trap)}” is kept as a mistake about this point.</p>`:''}${(p.st==='opposite'||p.st==='swap')&&p.why?.length?`<p style="margin-top:4px">${p.why.map(([k,x])=>REASON[k]?.(x)||'').join(' ')}</p>`:''}${p.st==='none'&&!p.open&&!p.trap&&r.text.trim()&&p.W?.miss.length?`<p class="hint" style="margin-top:4px">Not found: ${p.W.miss.map(x=>esc(x.d.t)).join(', ')}</p>`:''}${r.by&&(p.v==null||p.open)&&!res.wait&&r.text.trim()?decide(r,i,n):''}
${p.s>=.2&&!p.warn&&r.text.trim()?`<div class="near"><span>Closeness in meaning</span><u><i style="width:${pc(Math.max(0,p.s))}%"></i></u><span>${Math.max(0,p.s).toFixed(2)}</span></div>`:''}
${p.mix&&p.v<1?`<p class="warn">You wrote “${esc(p.mix[0].toLowerCase())}” in “${esc(p.mix[2])}”, but this point is about “${esc(p.mix[1].toLowerCase())}”.</p>${[p.mix[1],p.mix[0]].map(n=>meaningOf(Gloss.byName(n),q.ch)).join('')}`:p.need&&p.v<1?`<p class="warn">This point needs the word “${esc(p.need[0])}”.</p>`:p.warn&&p.v<1?`<p class="warn">Careful: “${esc(p.warn)}” sounds like a common mistake.</p>`:''}${p.v>0&&!res.wait&&r.text.trim()?p.ask&&!r.by?needBox(r.id,i,p.said||r.text,'res',n):`<button data-a="didnt" data-n="${n}" data-i="${i}">I didn’t say this</button>`:''}${r.by?p.v===0&&!p.open&&!res.wait&&r.text.trim()?`<button data-a="iOpen" data-n="${n}" data-i="${i}">I did say this</button>`:'':p.v<1&&!res.wait&&r.text.trim()?`<button data-a="did" data-n="${n}" data-i="${i}">I did say this. Count it and learn my wording</button>`:''}${p.v!==1&&!res.wait&&r.p.length>1?`<button data-a="notKey" data-n="${n}" data-i="${i}">Not a key point. Keep it as additional information</button>`:''}</li>`).join('')}</ul>${asideBox(r)}${extraBox(r,n)}
${r.mistake?`<p class="warn"><b>To correct:</b> ${esc(r.mistake)}</p>`:''}<details ${got<r.p.length&&!res.wait?'open':''}><summary>A full answer</summary><p>${esc(q.m)}</p></details>${r.next?`<details><summary>The same idea in another world</summary><p>${esc(r.next)}</p></details>`:''}${wordsOf(q)}`}
function exam(){const r=D.run.current;if(!r){view='home';return home()}const q=D.questions[r.q[r.i]];
  if(busy)return shell(`<h2>Marking your exam</h2><p class="status" id="step" role="status">${esc(busy)}</p>${opt()}`);
  return shell(`<p class="hint">Question ${r.i+1} of ${r.q.length}. Marks come at the end.</p><div class="bar"><i style="width:${r.i/r.q.length*100}%"></i></div><h2 class="ask">${esc(q.q)}</h2>
<textarea id="ans" class="page" rows="8" aria-label="Your answer" placeholder="Your own words, English or French."></textarea>
<div class="row" style="margin-top:14px"><button class="go" data-a="fwd">${r.i+1<r.q.length?'Next question':'Hand in my exam'}</button>${r.i?'<button class="soft" data-a="back">Back</button>':''}<button class="soft" data-a="pause">Pause</button></div>${opt()}${park()}`)}
function done(){const{rows,pct,prev}=res,wait=rows.flatMap(r=>r.p).filter(p=>p.v==null).length;return shell(`<p class="hint">Exam result${res.note?'. '+esc(res.note):''}</p><p class="big">${pct}%</p><p style="margin:8px 0 4px;font-size:18px">${wait?`So far. ${wait>1?wait+' points wait':'1 point waits'} for your decision below, and the mark follows.`:prev==null?'Your first mark. Next time, this is the one to beat.':pct>prev?`You beat your past self by ${pct-prev} points.`:pct===prev?'Level with your best. One more key point would do it.':`Your best is still ${prev}%. You were ${prev-pct} points away.`}</p>
${rows.map((r,n)=>`<details><summary><span style="flex:1">${esc(D.questions[r.id].q)}</span>${dots(r.p.map(x=>x.v),r.p.length)}</summary><p class="hint">You wrote</p><p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(r.text||'Nothing')}</p>${result(r,n)}</details>`).join('')}<div class="row" style="margin-top:16px"><button class="go" data-a="go" data-k="home">Back to the exam hall</button></div>`)}
function build(){
  if(edit)return editor();const c=D.chapters[ch],sub=ch?under(ch).length-1:0,n=ch?qsOf(ch).length:0;
  return`<div class="band"><div class="in head"><h1>Your questions</h1>${pick()}<details ${ch?'':'open'}><summary>Add a category</summary><div class="row"><input id="newch" placeholder="New name, for example Thermodynamics" aria-label="Name of the new category" style="flex:1 1 240px;width:auto;max-width:420px"><button class="line" data-a="addch">Add category</button>${ch?`<button class="line" data-a="addsub">Add inside ${esc(c.name)}</button>`:''}</div></details></div></div>
<div class="band"><div class="in stack">${ch?`<section class="sheet"><h2>${esc(pathOf(ch))}</h2>
${catEdit==='sites'?siteForm(ch):catEdit?`<div class="form"><label for="cn">Name<input id="cn" value="${esc(c.name)}"></label><label for="cp">Inside<select id="cp"><option value="">Nothing, a main category</option>${opts(c.parent,under(ch))}</select></label><div class="row"><button class="go" data-a="catSave">Save</button><button class="soft" data-a="catOff">Cancel</button></div></div>`
:`<div class="row" style="margin-top:12px"><button class="go" data-a="edit" data-k="">Write a question</button><button class="soft" data-a="sitesOn">Websites for definitions</button><button class="soft" data-a="catOn">Rename or move</button><button class="soft" data-a="delch" data-sure="Tap again: ${sub?sub+(sub>1?' subcategories':' subcategory')+' and ':''}${n} question${n===1?'':'s'} go too">Delete category</button></div>`}
<div class="qs">${grouped(i=>`<li class="two"><button data-a="edit" data-k="${i}"><span>${esc(D.questions[i].q)}</span></button><button class="soft" data-a="delq" data-k="${i}" aria-label="Delete the question ${esc(D.questions[i].q)}">Delete</button></li>`)||'<p class="hint" style="padding:12px 0">No questions yet.</p>'}</div></section>
<section class="sheet"><h2>Make questions from your course</h2><p class="hint" style="margin-top:6px">Copy the instructions, paste them in Claude followed by your chapter, then bring the answer back here. Claude writes the questions and the words for your glossary.</p>
${draft?`<div class="form">${draft.map((q,i)=>`<label class="row" style="flex-wrap:nowrap;align-items:flex-start;font-weight:400"><input type="checkbox" data-d="${i}" checked style="flex:none;width:22px;height:22px;margin-top:2px"><span><b>${esc(q.q)}</b><br><small>${q.pts.map(p=>esc(p.k)).join(' · ')}</small></span></label>`).join('')}${draft.words.length?`<p><b>Words for your glossary</b></p>${draft.words.map((w,i)=>`<label class="row" style="flex-wrap:nowrap;align-items:flex-start;font-weight:400"><input type="checkbox" data-w="${i}" checked style="flex:none;width:22px;height:22px;margin-top:2px"><span><b>${esc(w.name)}</b>${Gloss.byName(w.name)?' <small>already there, new synonyms are added</small>':''}<br><small>${esc(w.def)}</small></span></label>`).join('')}`:''}<div class="row"><button class="go" data-a="keep">Add the ticked ones</button><button class="soft" data-a="toss">Throw them away</button></div></div>`
:`<div class="form"><div><button class="soft" data-a="cpCourse">Copy the instructions</button></div><textarea id="paste" rows="6" aria-label="Claude’s answer" placeholder="Paste Claude’s answer here"></textarea><div><button class="go" data-a="mk">Read the questions</button></div></div>`}</section>`:''}</div></div>`}
function editor(){const q=edit.d;return shell(`<h2>${edit.id?'Edit question':'New question'}</h2><div class="form">
<label for="eq">Question<textarea id="eq" rows="2">${esc(q.q)}</textarea></label><label for="et">Category<select id="et">${opts(q.ch||ch)}</select></label><label for="em">A full answer <small>shown after you try</small><textarea id="em" rows="4">${esc(q.m)}</textarea></label>
<h3>Key points</h3><p class="hint">One idea per point, and only what a right answer needs. The rest goes in context or additional information.</p>${q.pts.map((p,i)=>`<div class="pt"><label for="k${i}">Point ${i+1}<textarea id="k${i}" data-p="k" class="grow" rows="1">${esc(p.k)}</textarea></label><div data-ideas="${i}">${ideaRow(p,i)}</div>
<label for="c${i}">Context <small>when or where this applies</small><textarea id="c${i}" class="grow" rows="1">${esc((p.ctx||[]).join('\n'))}</textarea></label><label for="a${i}">Additional information <small>one per line</small><textarea id="a${i}" class="grow" rows="1">${esc((p.add||[]).join('\n'))}</textarea></label><p class="hint">These two never lower your mark. If your answer says them, they show as extras.</p><details data-known="${i}" ${knownBox(p,i)?'':'hidden'}>${knownBox(p,i)}</details><div class="row acts">${q.pts.length>1?`<button class="soft" data-a="ptAside" data-i="${i}">Turn into additional information</button>`:''}${q.pts.length>1?`<button class="soft" data-a="rmp" data-i="${i}">Remove point ${i+1}</button>`:''}</div></div>`).join('')}
<div class="row"><button class="soft" data-a="addp">Add a key point</button></div><div class="row"><button class="go" data-a="saveq">Save question</button><button class="soft" data-a="cancel">Cancel</button>${edit.id?`${D.results[edit.id]?'<button class="soft" data-a="delr">Clear its score</button>':''}<button class="soft" data-a="delq" data-k="${edit.id}">Delete question</button>`:''}</div></div>`)}
const readEd=()=>{const L=s=>$(s).value.split('\n').map(x=>x.trim()).filter(Boolean);edit.d={...edit.d,q:$('#eq').value.trim(),ch:$('#et').value,m:$('#em').value.trim(),pts:edit.d.pts.map((p,i)=>{const k=$('#k'+i).value.replace(/\s+/g,' ').trim(),must=(p.must||[]).filter(w=>Must.has(k,w));return{...p,k,ctx:L('#c'+i),add:L('#a'+i),say:[...new Set([...(p.say||[]),...($('#n'+i)?.value.trim()?[$('#n'+i).value.replace(/\s+/g,' ').trim()]:[])])],trap:p.trap||[],must:must.length?must:undefined}})}};
function later(){const L=Object.entries(D.later).sort((a,b)=>!!a[1].done-!!b[1].done||b[1].at-a[1].at);
  return shell(`<h2>Parked for later</h2><p class="hint" style="margin-top:6px">The walls you chose not to climb mid-lesson. Take one when you feel like it.</p><div class="row" style="margin-top:14px"><input id="park" aria-label="Question to park" placeholder="What does quantified really mean?" style="flex:1 1 220px;width:auto"><button class="go" data-a="park">Park it</button></div>
<ul class="qs">${L.map(([id,x])=>`<li class="row" style="padding:8px 0;flex-wrap:nowrap"><input type="checkbox" data-l="${id}" ${x.done?'checked':''} style="flex:none;width:22px;height:22px" aria-label="Answered"><span style="flex:1;${x.done?'text-decoration:line-through;color:var(--mut)':''}">${esc(x.text)}${x.from?`<br><small class="hint">while on: ${esc(x.from)}</small>`:''}</span><button class="soft" data-a="dell" data-k="${id}" style="display:block;width:auto;padding:9px 14px">Delete</button></li>`).join('')||'<li class="hint" style="padding:14px 0">Nothing parked.</li>'}</ul>`)}

const short=()=>`<span id="st">${esc(BPA.state)}</span>`;
const qrSvg=()=>{const c=qrcode(0,'L');c.addData(BPA.pass());c.make();return c.createSvgTag(4,16)};
function sync(){if(offer)return shell(`<h2>Connect this device?</h2><p style="margin-top:10px">It will sync with <b>${esc(offer.repo)}</b>. Say yes only if this is your own repository.</p><div class="row" style="margin-top:16px"><button class="go" data-a="take">Connect</button><button class="soft" data-a="leave">No</button></div><p class="status" id="linkmsg" role="status"></p>`);
  return(how?shell(howTo().replace('class="sheet"','')):'')+shell(`<h2>Phone and laptop</h2><p style="margin-top:8px"><b>${short()}</b>${BPA.repo?` with ${esc(BPA.repo)}`:''}</p>
${BPA.repo?`<p class="hint" style="margin-top:6px">What you do here reaches your other devices in about 20 seconds while they are open.</p>${qr?`<div class="qr">${qrSvg()}</div><p>Point your phone’s camera at the code and open the link. Then tap Connect on the phone.</p><p class="warn">The code contains your key. Show it only to your own phone, and don’t send a picture of it. It hides by itself after two minutes.</p><div class="row" style="margin-top:12px"><button class="soft" data-a="qrOff">Hide the code</button></div>`:''}<div class="row" style="margin-top:14px">${qr?'':'<button class="go" data-a="qrOn">Connect my phone with a QR code</button>'}<button class="soft" data-a="syncNow">Sync now</button><button class="soft" data-a="unlink">Stop syncing this device</button></div>`
:`<p style="margin-top:12px"><b>Already connected on another device?</b> Open Sync there, show the QR code, and scan it with this device’s camera. Nothing to type.</p><h3 style="margin-top:24px">First device</h3><ol style="padding-left:20px;margin:14px 0;display:grid;gap:10px"><li><a href="https://github.com/new?name=evaluate-data&visibility=private" target="_blank" rel="noopener">Create a private repository</a> named evaluate-data. Leave it empty. Once is enough for all your devices.</li><li><a href="https://github.com/settings/personal-access-tokens/new?name=Evaluate&contents=write&expires_in=366" target="_blank" rel="noopener">Make a key for it</a>. Under Repository access, choose <b>Only select repositories</b> and pick only evaluate-data. Under Permissions, Contents must be Read and write.</li><li>Fill in both boxes below.</li></ol>
<div class="form"><label for="repo">Private repository<input id="repo" placeholder="yourname/evaluate-data" autocapitalize="off" autocomplete="off" spellcheck="false"></label><label for="key">Key <small>stays on this device</small><input id="key" type="password" autocomplete="off"></label><div><button class="go" data-a="link">Connect</button></div><p class="status" id="linkmsg" role="status"></p></div>`}
${alone()?'':`<div class="row" style="margin-top:14px"><button class="soft" data-a="install">Download the app</button></div>`}<details><summary>Backup file</summary><div class="row"><button class="soft" data-a="save">Save a backup</button><label class="row" style="font-weight:400">Restore one <input type="file" id="restore" accept=".json,application/json" style="width:auto"></label></div></details>
<p class="hint" style="margin-top:14px">This app keeps its own storage and its own repository. It refuses files and repositories that belong to another app.</p>`)}

/* ---------- the embeddings screen ---------- */
const lb={own:null,at:'',asked:false,all:false,r:{...Lab.STD},a:'The velocity is zero at the top.',b:'La vitesse est nulle au sommet.',out:null,res:null,std:null,q:null,say:'',map:null,tip:'',msg:''};
const SRC=[['model','Meaning','A small language model that has read millions of sentences'],['words','Words','Counts which words are there, nothing more'],['letters','Letters','Counts groups of three letters, so typos hurt less']];
const seg=(k,L,v)=>`<div class="seg" role="group">${L.map(([x,n])=>`<button data-a="part" data-k="${k}" data-x="${x}" aria-pressed="${String(v)===String(x)}">${n}</button>`).join('')}</div>`;
const num=x=>Math.abs(x)>=100?x.toFixed(0):Math.abs(x)>=10?x.toFixed(1):x.toFixed(3);
const verdict=(x,r)=>{const l=Lab.level(r)(x);return l>=.6-1e-9?'Got it':l>=.5-1e-9?'Nearly':'Missing'};
const COL=['#0c7a5a','#1d66a8','#8a5a00','#7a3a8c','#a8456b','#44606f'];
const describe=r=>`${{model:`Meaning, layer ${r.layer}, ${{mean:'average',first:'first piece',max:'strongest'}[r.pool]}${r.dims<384?`, ${r.dims} numbers`:''}`,words:'Words',letters:'Letters'}[r.src]}${r.unit?'':', real lengths'}. ${esc(r.f)}`;
function lab(){if(Lab.ready&&lb.ver!==Gloss.ver)retest();const r=lb.r,use=active(),t=lb.res,L=[['std',{...Lab.STD,acc:lb.std?.acc}],...Object.entries(D.recipes).sort((a,b)=>b[1].at-a[1].at).map(([k,x])=>[k,{...x,acc:lb.accs?.[k]??x.acc}])];
  let bad='';try{Lab.compile(r.f)}catch(e){bad=String(e)}const F=Lab.FORMULAS.find(x=>x[1]===r.f);
  return`<div class="band"><div class="in head"><h1>Embeddings</h1><p style="max-width:62ch">An embedding turns a sentence into a list of numbers. When two lists are close, the sentences mean nearly the same thing. Here you build that list, choose what “close” means, and see how well it marks.</p><p class="hint" style="max-width:62ch;margin-top:8px">${byWords()?'Your answers are marked with words and dictionaries, without any AI. An embedding is a small AI model; it marks only if you choose one below.':'An embedding marks your answers now.'}</p></div></div>
<div class="band"><div class="in stack">
<section class="sheet"><h2>Build your embedding</h2>
<div class="bench" style="margin-top:14px" aria-live="polite">${t?`<span class="big">${t.acc}%</span><span><b>${t.ok} of ${t.n} key points marked right</b><br>${lb.std?`The standard one gets ${lb.std.acc}%. Without your glossary, this one gets ${lb.bare}%. `:''}${lb.own?.acc!=null&&lb.own.at===own()?`<b>${lb.own.acc}% on your own questions.</b> `:''}<span class="more">${t.given} given by mistake, ${t.missed} missed, ${t.half} half right.</span></span>`:bad?`<span class="big">?</span><span>${esc(bad)}</span>`:`<span class="big">?</span><span><button class="go" data-a="bench">Test it</button><br><span id="labmsg">${esc(lb.msg)||'Fetches 7 MB of test answers, once per device.'}</span></span>`}</div>
<div class="form"><div><label>1. What it looks at</label>${seg('src',SRC,r.src)}<p class="hint" style="margin-top:6px">${SRC.find(x=>x[0]===r.src)[2]}.</p></div>
${r.src==='model'?`<div><label for="rl">2. How deep to read: layer ${r.layer} of 12 <small>early layers see words, late ones see meaning</small></label><input type="range" id="rl" data-r="layer" min="1" max="12" step="1" value="${r.layer}"></div>
<div><label>3. How to sum up the sentence</label>${seg('pool',[['mean','Average of all pieces'],['max','Strongest value'],['first','First piece only']],r.pool)}</div>
<div><label>4. How many numbers to keep</label>${seg('dims',[8,32,64,128,256,384].map(x=>[x,x]),r.dims)}</div>`:''}
<div><label>${r.src==='model'?5:2}. Arrow length</label>${seg('unit',[[true,'Make every arrow length 1'],[false,'Keep the real lengths']],r.unit)}</div>
<div><label>${r.src==='model'?6:3}. How to compare two arrows</label>${seg('f',Lab.FORMULAS.map(x=>[x[1],x[0]]),r.f)}<label for="rf" style="margin-top:12px">Formula <small>change it as you like; bigger must mean closer</small></label><input id="rf" class="mono" data-r="f" value="${esc(r.f)}" autocapitalize="off" autocomplete="off" spellcheck="false">
<p class="hint" style="margin-top:6px">${bad?`<b style="color:var(--bad)">${esc(bad)}</b>`:F?F[2]+'.':'Your own formula.'} You can use <code>dot</code>, <code>lenA</code>, <code>lenB</code>, <code>dist</code> (straight line), <code>city</code> (along the grid), and sqrt, abs, exp, log, acos, min, max.</p></div>
<details><summary>How the test works</summary><p>87 kinematics answers were marked by hand. The marks “Got it” and “Nearly” are set on 32 of them. The score comes from the other 55, which hold ${t?t.n:140} key points. Your glossary counts too. A gap of 3 or 4 points can still be luck.</p>${t?`<p class="hint" style="margin-top:8px">${t.given} points were given by mistake, ${t.missed} missed and ${t.half} half right. With this embedding, “Got it” starts at ${num(t.got)} and “Nearly” at ${num(t.near)}.</p>`:''}</details>
<div class="row"><input id="rn" aria-label="Name of this embedding" placeholder="Name it" value="${r.id==='std'?'':esc(r.name)}" style="flex:1 1 180px;width:auto;max-width:300px"><button class="go" data-a="recUse" ${t?'':'disabled'}>Save and use for marking</button><button class="soft" data-a="recSave" ${t?'':'disabled'}>Save only</button></div></div></section>
${ownView()}<section class="sheet"><h2 style="margin-bottom:12px">What marks your answers</h2><div class="rec"><span><b>Words and dictionaries</b>${byWords()?' · used for marking':''}<br><small class="hint">No AI. Looks for each idea of a key point, and asks you when it is not sure.</small></span><b></b><div class="row">${byWords()?'':'<button class="soft" data-a="wordsOn">Use for marking</button>'}</div></div>${L.map(([id,x])=>`<div class="rec"><span><b>${esc(x.name)}</b>${!byWords()&&use.id===id?' · used for marking':''}<br><small class="hint">${describe(x)}</small></span><b>${x.acc!=null?x.acc+'%':''}</b><div class="row">${!byWords()&&use.id===id?'':`<button class="soft" data-a="recOn" data-k="${id}">Use for marking</button>`}<button class="soft" data-a="recOpen" data-k="${id}">Open</button>${id==='std'?'':`<button class="soft" data-a="recDel" data-k="${id}">Delete</button>`}</div></div>`).join('')}</section>
<section class="sheet"><h2>Compare two sentences</h2><div class="form"><label for="la">First sentence<input id="la" value="${esc(lb.a)}"></label><label for="lbb">Second sentence<input id="lbb" value="${esc(lb.b)}"></label><div class="row"><button class="go" data-a="cmp">Compare</button><span class="hint" id="cmpmsg" role="status"></span></div></div>
${lb.out?`<p style="margin-top:16px"><b>What the embedding sees</b></p>${lb.out.pcs.map((p,i)=>`<div class="pcs">${p.map(x=>`<i>${esc(x.replace('▁',''))||'·'}</i>`).join('')}</div><canvas class="strip" data-strip="${i}" height="34" role="img" aria-label="The numbers of sentence ${i+1}"></canvas>`).join('')}<p class="hint" style="margin-top:6px">Each stripe is one number: coral above zero, blue below. Sentences that mean the same have similar stripes.</p>
<details><summary>Show the numbers</summary><p class="mono" style="overflow-wrap:anywhere">${lb.out.v.map((v,i)=>`${i+1}: ${[...v].slice(0,24).map(num).join(', ')}…`).join('<br><br>')}</p><p class="hint" style="margin-top:8px">The first 24 of ${lb.out.v[0].length}.</p></details>
<table class="fx">${lb.out.rows.map(([n,f,x,mine])=>`<tr><td><b>${esc(n)}</b><small class="mono">${esc(f)}</small></td><td>${num(x)}${mine?`<small>${mine}</small>`:''}</td></tr>`).join('')}</table>${lb.out.clash?`<p class="warn">Your glossary says no: ${esc(lb.out.clash[0].toLowerCase())} and ${esc(lb.out.clash[1].toLowerCase())} must not be mixed up. When marking, these two are never taken for each other.</p>`:''}`:''}</section>
<section class="sheet"><h2>Meaning map</h2><p class="hint" style="margin-top:6px">Every way of saying a key point is a dot, and close meanings sit together. Crosses are common mistakes. Your sentences are stars. The map flattens many directions into two, so distances are approximate.</p>
<div class="form"><label for="mq">Question<select id="mq">${kids(null).flatMap(qsOf).map(i=>`<option value="${i}" ${i===lb.q?'selected':''}>${esc(D.questions[i].q)}</option>`).join('')}</select></label><label for="ms">Your answer <small>optional</small><textarea id="ms" rows="2">${esc(lb.say)}</textarea></label><div class="row"><button class="go" data-a="mapGo">Draw the map</button><span class="hint" id="mapmsg" role="status"></span></div></div>${lb.map?mapSvg():''}</section></div></div>`}
function mapSvg(){const M=lb.map,X=M.xy.map(p=>p[0]),Y=M.xy.map(p=>p[1]),x0=Math.min(...X),x1=Math.max(...X),y0=Math.min(...Y),y1=Math.max(...Y),W=640,H=420,P=34;
  const at=([x,y])=>[P+(x-x0)/((x1-x0)||1)*(W-2*P),P+(y-y0)/((y1-y0)||1)*(H-2*P)];
  const mark=(d,i)=>{const[x,y]=at(M.xy[i]).map(v=>+v.toFixed(1)),c=COL[d.p%COL.length],a=`data-a="tip" data-k="${i}" role="button" tabindex="0" aria-label="${esc(d.t)}"`,on=lb.tip===i?`<circle cx="${x}" cy="${y}" r="17" fill="none" stroke="#14284b" stroke-width="2"/>`:'';
    return on+(d.k==='you'?`<path ${a} transform="translate(${x} ${y})" d="M0-14 4-5 14-4 6 3 9 13 0 7-9 13-6 3-14-4-4-5z" fill="#14284b" stroke="#fff" stroke-width="1.5"/>`:d.k==='no'?`<g ${a}><circle cx="${x}" cy="${y}" r="14" fill="transparent"/><path d="M${x-6} ${y-6}l12 12m0-12l-12 12" stroke="${c}" stroke-width="3.5" stroke-linecap="round"/></g>`:`<circle ${a} cx="${x}" cy="${y}" r="9" fill="${c}"/>`)};
  const d=M.L[lb.tip];return`<svg class="map" viewBox="0 0 ${W} ${H}">${M.L.map(mark).join('')}</svg><p style="min-height:52px;margin-top:10px">${d?`<b>${d.k==='you'?'You':d.k==='no'?'Mistake about point '+(d.p+1):'Point '+(d.p+1)}:</b> ${esc(d.t)}`:'Tap a dot, a cross or a star to read its sentence.'}</p><ul class="key">${M.pts.map((k,i)=>`<li><b style="background:${COL[i%COL.length]}">${i+1}</b>${esc(k)}</li>`).join('')}</ul>`}
function drawLab(){V.querySelectorAll('[data-strip]').forEach(c=>{const v=lb.out.v[c.dataset.strip],n=v.length>384?v.filter((_,i)=>lb.out.v[0][i]||lb.out.v[1][i]):v,g=c.getContext('2d');c.width=Math.max(1,n.length);let m=0;for(const x of n)m=Math.max(m,Math.abs(x));m*=.6;n.forEach((x,i)=>{const a=Math.min(1,Math.abs(x)/(m||1));g.fillStyle=x>=0?`rgba(214,72,42,${a})`:`rgba(29,70,118,${a})`;g.fillRect(i,0,1,34)})})}
async function loadBench(tell){if(Lab.ready)return;const j=await(await fetch('lab.json')).json();let b=await cache.get('lab.bin2');
  if(!b){const r=await fetch('lab.bin');if(!r.ok)throw Error('lab');const rd=r.body.getReader(),P=[];let n=0;for(;;){const{done:e,value}=await rd.read();if(e)break;P.push(value);n+=value.length;tell?.(`Fetching the test: ${(n/1e6).toFixed(1)} of 6.7 MB.`)}b=await new Blob(P).arrayBuffer();cache.set('lab.bin2',b)}
  Lab.setBench(j,b)}
const retest=()=>{lb.res=null;lb.out=null;lb.map=null;if(!Lab.ready)return;if(lb.ver!==Gloss.ver){lb.ver=Gloss.ver;lb.std=Lab.test(Lab.STD,false);lb.accs={}}for(const[k,x]of Object.entries(D.recipes))if(!lb.accs[k])try{lb.accs[k]=Lab.test(x,false).acc}catch{}
  try{const s=lb.r.id==='std';lb.res=s?lb.std:Lab.test(lb.r);lb.bare=Lab.test(lb.r,!s,false).acc}catch(e){if(typeof e!=='string')throw e}};
const keepText=()=>{const g=(s,k)=>{const e=$(s);if(e)lb[k]=e.value};g('#la','a');g('#lbb','b');g('#ms','say');g('#mq','q');const n=$('#rn');if(n)lb.r.name=n.value.trim()};
const relab=()=>{const id=document.activeElement?.id,y=scrollY;render();if(id)document.getElementById(id)?.focus({preventScroll:true});scrollTo(0,y)};
const setR=(k,x)=>{keepText();const c={layer:Number,dims:Number,unit:v=>v===true||v==='true'}[k];const was=lb.r.id;lb.r={...lb.r,[k]:c?c(x):x};if(was==='std'){lb.r.id=null;lb.r.name=''}retest();lb.own=null;relab();if(lb.asked)runOwn()};
const setPart=t=>setR(t.dataset.r,t.value);
const need=async(r,say)=>{if(r.src==='model'){const old=say;const tick=setInterval(()=>old(engMsg),300);try{await loadEngine()}finally{clearInterval(tick);old('')}}};
const saveRec=async on=>{keepText();const{id,...r}=lb.r,t=lb.res;const key=id&&id!=='std'?id:uid(),name=r.name||'Embedding '+(Object.keys(D.recipes).length+1);if(lb.accs)delete lb.accs[key];await put('recipes',key,{...r,id:key,name,got:t.got,near:t.near,acc:t.acc,at:Date.now()});lb.r={...D.recipes[key]};if(on)await put('settings','main',{...D.settings.main,recipe:key,by:'close'});relab();toast(on?`${name} now marks your answers.`:`${name} is saved.`)};
const labActions={
  part:b=>setR(b.dataset.k,b.dataset.x),
  bench:async()=>{keepText();const say=m=>{lb.msg=m;const e=$('#labmsg');if(e)e.textContent=m};try{await loadBench(say)}catch{return say('The test could not be fetched. Try again when you are online.')}lb.msg='';retest();if(view==='lab')relab()},
  recSave:()=>saveRec(false),recUse:()=>saveRec(true),
  recOn:async b=>{keepText();await put('settings','main',{...D.settings.main,recipe:b.dataset.k,by:'close'});relab();toast(active().name+' now marks your answers.')},
  wordsOn:async()=>{keepText();await put('settings','main',{...D.settings.main,by:'words'});relab();toast('Words and dictionaries now mark your answers.')},
  recOpen:b=>{keepText();const k=b.dataset.k;lb.r=k==='std'?{...Lab.STD}:{...D.recipes[k],id:k};retest();lb.own=null;relab();scrollTo(0,0);if(lb.asked)runOwn()},
  recDel:async b=>{keepText();await trash([['recipes',b.dataset.k]],'Embedding');if(lb.r.id===b.dataset.k)lb.r={...lb.r,id:null};relab()},
  cmp:async()=>{keepText();if(!lb.a.trim()||!lb.b.trim())return toast('Write both sentences first.');const m=x=>{const e=$('#cmpmsg');if(e)e.textContent=x},r={...lb.r};try{Lab.compile(r.f)}catch(e){return toast(String(e))}
    try{await need(r,m)}catch{return m('The meaning engine could not load here.')}const v=[await Lab.vec(lb.a,r),await Lab.vec(lb.b,r)],L=lb.res||r,mine=Lab.raw(v[0],v[1],r.f);
    lb.out={clash:Gloss.clash(Gloss.find(lb.a),Gloss.find(lb.b)),v,pcs:[lb.a,lb.b].map(t=>r.src==='model'?Engine.pieces(t):r.src==='words'?t.split(/\s+/):t.replace(/\s+/g,' ').match(/.{1,3}/g)),rows:[...Lab.FORMULAS.map(([n,f])=>[n,f,Lab.raw(v[0],v[1],f),f===r.f?verdict(mine,L):'']),...(Lab.FORMULAS.some(x=>x[1]===r.f)?[]:[['Yours',r.f,mine,verdict(mine,L)]])]};if(view==='lab')relab()},
  mapGo:async()=>{keepText();const q=D.questions[lb.q];if(!q)return toast('Choose a question first.');const m=x=>{const e=$('#mapmsg');if(e)e.textContent=x},r={...lb.r};
    const L=q.pts.flatMap((p,i)=>[...lines(p)[0].map(t=>({t,p:i})),...lines(p)[1].map(t=>({t,p:i,k:'no'}))]);units(lb.say).filter(u=>!u.whole).forEach(u=>L.push({t:u.text,p:0,k:'you'}));
    try{await need(r,m)}catch{return m('The meaning engine could not load here.')}const vs=[];for(const[i,d]of L.entries()){m(`Placing sentence ${i+1} of ${L.length}.`);vs.push(await Lab.vec(d.t,r))}
    lb.tip='';lb.map={L,xy:Lab.flat(vs),pts:q.pts.map(p=>p.k)};if(view==='lab')relab()},
  tip:b=>{keepText();lb.tip=+b.dataset.k;relab()},
  seeMap:async()=>{const r=res.rows[0];lb.q=r.id;lb.say=r.text;lb.r={...active()};lb.map=null;retest();go('lab');$('#ms').scrollIntoView({block:'center'});await labActions.mapGo();$('.map')?.scrollIntoView({block:'center'})}
};


/* ---------- context and additional information ---------- */
// shown after marking; never part of the mark
function asideBox(r){const q=D.questions[r.id],part=(n,L)=>L.length?`<h3>${n}</h3><ul>${L.map(t=>{const on=r.aside?.includes(t);return`<li class="${on?'on':''}"><span>${esc(t)}</span>${r.text.trim()?`<small>${on?'You said it':'Not in your answer'}</small>`:''}</li>`}).join('')}</ul>`:'',all=k=>[...new Set(q.pts.flatMap(p=>p[k]||[]))],c=part('Context',all('ctx')),a=part('Additional information',all('add'));
  return c||a?`<section class="aside">${c}${a}<p class="hint">Good to know, never needed for your mark.</p></section>`:''}
const plain=t=>t.toLowerCase().replace(/[\s.]+$/,'').replace(/\s+/g,' ');
// adds one line to a point; the same sentence can then no longer stand for a key point
const withAside=(pts,at,t,from={})=>pts.map((x,j)=>{const say=(x.say||[]).filter(s=>plain(s)!==plain(t));return j!==at?{...x,say}:{...x,say,ctx:[...new Set([...(x.ctx||[]),...(from.ctx||[])])],add:[...new Set([...(x.add||[]),t,...(from.add||[])])]}});
const closest=async(pts,t)=>{if(byWords())try{await Words.load();const A=Ideas.answer(t),L=pts.map(p=>Ideas.test(Ideas.ideas(p.k,p),A,{}).W?.share||0);return Math.max(0,L.indexOf(Math.max(...L)))}catch{return 0}try{const v=await emb(t);let b=[-2,0];for(const[j,p]of pts.entries()){const c=Engine.cos(v,await emb(p.k));if(c>b[0])b=[c,j]}return b[1]}catch{return 0}};
const reMark=async r=>{if(view==='done'){res.pct=pc(mean(res.rows.map(x=>mean(x.p.map(p=>p.v)))));await put('exams',res.id,exDoc())}};

// your word is the last one, and it is remembered
const decided=async(b,v,m)=>{const r=res.rows[b.dataset.n];Object.assign(r.p[b.dataset.i],{v,sure:true,you:true,open:false,trap:null});await saveRow(r);await reMark(r);const y=scrollY;render();scrollTo(0,y);toast(m)};
async function settle(b,f){const r=res.rows[b.dataset.n],i=+b.dataset.i,q=D.questions[r.id];await put('questions',r.id,{...q,pts:q.pts.map((x,j)=>j===i?f(x,b.dataset.f):x)});markPoint(r,i);r.p[i].open=r.p[i].v!==1;await saveRow(r);await reMark(r);const y=scrollY;render();scrollTo(0,y);if(r.p[i].v===1)toast('Got it. This is remembered for next time.')}
// another definition for a point, with the website it comes from
const accept=(p,d)=>({...p,say:[...new Set([...(p.say||[]),d.t])],...(d.u?{from:{...(p.from||{}),[plain(d.t)]:{w:d.w,u:d.u}}}:{})});

/* ---------- what you said beyond the key points ---------- */
function extraBox(r,n){if(res.wait||!r.text.trim()||!r.extra)return'';const X=r.extra,a=j=>`data-n="${n}" data-j="${j}"`;
  return`<section class="extra">${X.length?`<h3>Details you added</h3><p class="hint">${'They are not in your key points, so they count neither for nor against you. When a page says the same, it is quoted. Otherwise the app cannot tell if they are true.'}</p>`:''}${X.map((x,j)=>`<div class="hit">${x.done?`<p>${esc(x.t)}</p><p class="hint" role="status">${esc(x.done)}</p>`:x.edit?`<label>One idea, in a few words<textarea class="grow" rows="1" data-xt ${a(j)}>${esc(x.t)}</textarea></label><div class="row"><button class="go" data-a="xSave" ${a(j)}>Save as a key point</button><button class="line" data-a="xAside" ${a(j)}>Save as additional information</button><button class="soft" data-a="xBack" ${a(j)}>Cancel</button></div>`:`<p>${esc(x.t)}</p>${x.ok?`<p class="hint">${esc(x.ok.w)} says it too: ${esc(x.ok.t)}</p>`:''}<div class="row"><button class="soft" data-a="xAside" ${a(j)}>Keep as additional information</button><button class="soft" data-a="xEdit" ${a(j)}>Make it a key point</button><button class="soft" data-a="xFull" ${a(j)}>Add to my full answer</button><button class="soft" data-a="xDrop" ${a(j)}>Ignore</button></div>`}</div>`).join('')}<button class="soft add" data-a="xNew" data-n="${n}">Add a detail</button></section>`}
const xOf=b=>res.rows[b.dataset.n].extra[b.dataset.j];
const extraActions={
  xEdit:b=>{xOf(b).edit=true;render();$(`[data-xt][data-n="${b.dataset.n}"][data-j="${b.dataset.j}"]`)?.focus()},
  xNew:b=>{const L=res.rows[b.dataset.n].extra;L.push({t:'',edit:true,fresh:true});render();$(`[data-xt][data-n="${b.dataset.n}"][data-j="${L.length-1}"]`)?.focus()},
  xBack:b=>{const x=xOf(b);if(x.fresh)res.rows[b.dataset.n].extra.splice(+b.dataset.j,1);else x.edit=false;render()},
  xAside:async b=>{const x=xOf(b),r=res.rows[b.dataset.n],q=D.questions[r.id],t=x.t.replace(/\s+/g,' ').trim();if(!t)return toast('Write the detail first.');await put('questions',r.id,{...q,pts:withAside(q.pts,await closest(q.pts,t),t)});if(!x.fresh)r.aside=[...(r.aside||[]),t];r.extra.splice(+b.dataset.j,1);render();toast('Kept as additional information.')},
  // the question changed, so the same answer is marked again
  notKey:async b=>{const r=res.rows[b.dataset.n],i=+b.dataset.i,q=D.questions[r.id],p=q.pts[i],rest=q.pts.filter((_,j)=>j!==i),pts=withAside(rest,await closest(rest,p.k),p.k,p);await put('questions',r.id,{...q,pts});r.p.splice(i,1);
    if(r.text.trim()){const g=await grade([{id:r.id,text:r.text,at:r.at}]);if(!g.err)Object.assign(r,g.rows[0])}await saveRow(r);await reMark(r);render();toast('Now additional information. Your answer was marked again.')},
  xDrop:b=>{res.rows[b.dataset.n].extra.splice(+b.dataset.j,1);render()},
  // counted from the next try: a point added now must not raise the mark already given
  xSave:async b=>{const x=xOf(b),r=res.rows[b.dataset.n],k=x.t.replace(/\s+/g,' ').trim();if(!k)return toast('Write the idea first.');const q=D.questions[r.id];await put('questions',r.id,{...q,pts:[...q.pts,{k,say:[],trap:[]}]});await saveRow(r);x.t=k;x.edit=false;x.done='Now a key point. It counts from your next try.';render()},
  xFull:async b=>{const x=xOf(b),r=res.rows[b.dataset.n],q=D.questions[r.id],m=(q.m||'').trim();await put('questions',r.id,{...q,m:(m?m+(/[.!?]$/.test(m)?' ':'. '):'')+x.t.replace(/[.]*$/,'.')});x.done='Added to your full answer.';render()}
};

/* ---------- the words a key point cannot do without ---------- */
const mustRow=(p,i)=>{const W=Must.words(p.k||''),on=Must.of(p),old=(p.must||[]).length>Must.MAX;return W.length?`<p class="hint">${old?`You had tapped ${p.must.length} words, so an answer needed all of them at once. They are no longer required: the meaning decides.`:'Usually none does. Tap one only when two points sound alike, like “client” against “server”: an answer without it is then refused. Two at most.'}</p><div class="must">${W.map(w=>`<button data-a="must" data-i="${i}" data-k="${esc(w)}" aria-pressed="${on.some(x=>Must.has(x,w))}">${esc(w)}</button>`).join('')}</div>`:''};
// after a wrong mark: which word was missing?
const needBox=(id,i,text,from,n='')=>{const W=Must.words(D.questions[id].pts[i].k).filter(w=>!Must.has(text,w)).slice(0,8),a=`data-q="${id}" data-i="${i}" data-n="${n}" data-from="${from}"`;return`<div class="need"><p class="hint">${W.length?'Which missing word makes the difference? From now on, this point will need it.':'Your sentence has all the words of this point.'}</p><div class="must">${W.map(w=>`<button data-a="need" ${a} data-k="${esc(w)}">${esc(w)}</button>`).join('')}<button data-a="need" ${a} data-k="">${W.length?'None of these':'It is a mistake'}</button></div></div>`};
async function needWord(b){const id=b.dataset.q,i=+b.dataset.i,w=b.dataset.k,q=D.questions[id],r=b.dataset.from==='res'?res.rows[b.dataset.n]:null,said=(r?r.p[i].said||r.text:lb.own.bad[b.dataset.n].text).slice(0,300);
  // no word chosen: the sentence itself becomes a common mistake of this point
  const full=w&&Must.of(q.pts[i]).length>=Must.MAX,pts=q.pts.map((p,j)=>j!==i?p:w&&!full?{...p,must:[...Must.of(p),w]}:{...p,trap:[...(p.trap||[]),said]});await put('questions',id,{...q,pts});
  if(r){Object.assign(r.p[i],{v:0,ask:false,mix:null,warn:'',need:w&&!full?[w,said]:null});await saveRow(r);if(view==='done'){res.pct=pc(mean(res.rows.map(x=>mean(x.p.map(p=>p.v)))));await put('exams',res.id,exDoc())}render()}else await runOwn();
  toast(full?'This point already needs two words, so your sentence is kept as a mistake instead.':w?`This point now needs “${w}”.`:'Kept as a common mistake of this point.')}

/* ---------- the embedding against your own questions ---------- */
// what can be checked with key points alone: the full answer reaches every point, one point does not tick its neighbours, your other wordings are recognised, your mistakes are not
const KIND={full:'Full answers reach their points',apart:'Points not taken for each other',say:'Your other wordings recognised',trap:'Your mistakes refused'};
async function ownTest(r,tell,stop){const ids=qsOf(own()).filter(i=>D.questions[i].pts.length),o={n:0,ok:0,kind:{},bad:[],at:own(),q:ids.length},sim=r.id==='std'?Engine.cos:Lab.sim(r),V=t=>r.id==='std'?emb(t):Lab.vec(t,r);
  for(const[c,id]of ids.entries()){tell(`Question ${c+1} of ${ids.length}. The first time can take a few minutes.`);const q=D.questions[id],P=await withWords(id,r,r.id==='std'?await vectors(id):await phrases(id,r));if(stop())return null;
    const mark=async(t,pts=P)=>{const U=units(t);for(const u of U){u.v=await V(u.text);u.T=Gloss.find(u.text)}return score(U,pts,sim)};
    const note=(k,good,i,text)=>{const x=o.kind[k]||=[0,0];x[1]++;o.n++;if(good){x[0]++;o.ok++}else o.bad.push({k,id,i,text})};
    if(q.m?.trim())(await mark(q.m)).forEach((x,i)=>note('full',x.v===1,i,q.m));
    for(const[i,p]of q.pts.entries()){if(q.pts.length>1)(await mark(p.k)).forEach((x,j)=>j!==i&&note('apart',x.v===0,j,p.k));
      for(const[s,t]of(p.say||[]).entries()){const cut=L=>L.filter((_,j)=>j!==s+1),one=P.map((x,j)=>j===i?{...x,ok:cut(x.ok),okT:cut(x.okT)}:x);note('say',(await mark(t,one))[i].v===1,i,t)}
      for(const t of p.trap||[])note('trap',(await mark(t))[i].v===0,i,t)}
    if(stop())return null}
  o.acc=o.n?Math.round(o.ok/o.n*100):null;return o}
const own=()=>D.chapters[lb.at]?lb.at:(lb.at=chain(ch)[0]||kids(null)[0]||null);
async function runOwn(){const me=lb.job=(lb.job||0)+1,m=x=>{const e=$('#ownmsg');if(e)e.textContent=x},stop=()=>lb.job!==me,r={...lb.r};lb.asked=true;try{Lab.compile(r.f)}catch{return}
  try{if(r.src==='model')await need(r,m);if(r.id!=='std'&&!lb.res){await loadBench(m);retest()}if(lb.res&&r.id!=='std')Object.assign(r,{got:lb.res.got,near:lb.res.near});const o=await ownTest(r,m,stop);if(!o||stop())return;lb.own=o;m('')}
  catch(e){console.error(e);if(!stop())m('That test could not run here. Try again when you are online.');return}
  if(view==='lab'){keepText();relab()}}
function ownView(){const o=lb.own,said={full:b=>`The full answer does not reach “${b}”.`,apart:(b,t)=>`Saying “${t}” also ticks “${b}”.`,say:(b,t)=>`“${t}” is not recognised as “${b}”.`,trap:(b,t)=>`The mistake “${t}” still earns “${b}”.`};
  return`<section class="sheet"><h2>Test it on your own questions</h2><p class="hint" style="margin-top:6px">The key points are what every answer is compared with. This checks that the embedding reads yours correctly.</p>
<div class="row" style="margin-top:14px"><select id="ownat" aria-label="Category to test" style="flex:1 1 200px;width:auto">${opts(own())}</select><button class="go" data-a="ownGo">Test my key points</button></div><p class="status" id="ownmsg" role="status"></p>
${o&&o.at===own()?o.n?`<p class="big">${o.acc}%</p><p>${o.ok} of ${o.n} checks right, on ${o.q} question${o.q>1?'s':''}.</p><dl class="props wide">${Object.entries(KIND).filter(([k])=>o.kind[k]).map(([k,n])=>`<div><dt>${n}</dt><dd>${o.kind[k][0]} of ${o.kind[k][1]}</dd></div>`).join('')}</dl>
${o.bad.length?`<h3 style="margin-top:24px">What to improve</h3>${o.bad.slice(0,lb.all?999:5).map((b,n)=>{const p=D.questions[b.id]?.pts[b.i];return p?`<div class="hit" style="margin-top:14px"><p>${esc(said[b.k](p.k,b.text))}</p>${b.k==='apart'||b.k==='trap'?needBox(b.id,b.i,b.text,'lab',n):''}<div><button class="soft" data-a="ownOpen" data-k="${b.id}">Open the question</button></div></div>`:''}).join('')}${o.bad.length>5&&!lb.all?`<div style="margin-top:14px"><button class="soft" data-a="ownAll">Show all ${o.bad.length}</button></div>`:''}`:'<p style="margin-top:14px">Nothing to improve here.</p>'}`:'<p>No key points to test in this category yet.</p>':''}</section>
`}
const mustActions={
  must:b=>{readEd();const i=+b.dataset.i,p=edit.d.pts[i],w=b.dataset.k,M=Must.of(p),on=M.some(x=>Must.has(x,w));if(!on&&M.length>=Must.MAX)return toast('Two words at most. More would ask you to recite instead of understand.');p.must=on?M.filter(x=>!Must.has(x,w)):[...M,w];$(`[data-must="${i}"]`).innerHTML=mustRow(p,i)},
  didnt:async b=>{const r=res.rows[b.dataset.n],i=+b.dataset.i,p=r.p[i];if(!r.by){p.ask=true;return render()}
    const q=D.questions[r.id],t=(p.said||r.text).slice(0,300);await put('questions',r.id,{...q,pts:q.pts.map((x,j)=>j===i?{...x,say:(x.say||[]).filter(s=>plain(s)!==plain(t)),trap:[...(x.trap||[]),t]}:x)});Object.assign(p,{v:0,st:'none',why:[],trap:t});await saveRow(r);await reMark(r);render();toast('Taken back. Next time, that sentence will not be enough.')},
  iHalf:b=>decided(b,.5,'Half a mark.'),
  iNo:async b=>{const r=res.rows[b.dataset.n],i=+b.dataset.i,p=r.p[i],q=D.questions[r.id],t=(p.x?Ideas.sents(r.text)[0]||r.text:p.said||r.text).slice(0,300);if(p.v>0)await put('questions',r.id,{...q,pts:q.pts.map((x,j)=>j===i?{...x,say:(x.say||[]).filter(s=>plain(s)!==plain(t)),trap:[...new Set([...(x.trap||[]),t])]}:x)});await decided(b,0,'Taken back. Next time, that sentence will not be enough.')},
  iYes:async b=>{const r=res.rows[b.dataset.n],i=+b.dataset.i,p=r.p[i],q=D.questions[r.id],loose=(p.why||[]).filter(w=>w[0]==='loose').flatMap(w=>w[1]),only=!p.x&&p.why?.length&&p.why.every(w=>w[0]==='loose')&&!p.W?.miss.some(x=>!x.d.off);
    const said=(p.x?Ideas.core(r.text):p.said||r.text).replace(/\s+/g,' ').trim().slice(0,300),x=q.pts[i];let y;
    if(only){const eq={...(x.eq||{})};for(const l of loose)eq[l.d.f]=[...new Set([...(eq[l.d.f]||[]),l.w.f])];y={...x,eq}}else y={...x,say:[...new Set([...(x.say||[]),said])],trap:(x.trap||[]).filter(t=>plain(t)!==plain(said))};
    await put('questions',r.id,{...q,pts:q.pts.map((z,j)=>j===i?y:z)});await decided(b,1,only?'Counted. These words are accepted from now on.':'Counted. That sentence is accepted from now on.')},
  // one idea settled at a time; the point is marked again at once
  iOff:b=>settle(b,(p,f)=>({...p,off:[...new Set([...(p.off||[]),...f.split('|')])]})),
  iEq:b=>settle(b,(p,f)=>({...p,eq:{...(p.eq||{}),...Object.fromEntries(f.split('|').map(g=>[g,[...new Set([...(p.eq?.[g]||[]),b.dataset.w])]]))}})),
  need:needWord,
  ownGo:()=>{keepText();runOwn()},ownAll:()=>{keepText();lb.all=true;relab()},ownOpen:b=>{const id=b.dataset.k;ch=D.questions[id].ch;view='build';A.edit(b)}
};

/* ---------- the glossary screen ---------- */
const chipsOf=t=>{const L=[...Gloss.find(t||'')];return L.length?`<div class="pcs">${L.map(id=>{const n=Gloss.twins(id).map(Gloss.name);return`<i>${esc(Gloss.name(id))}${n.length?` <span class="ne">≠ ${esc(n.join(', '))}</span>`:''}</i>`}).join('')}</div>`:''};
const autoList=p=>{const g=helped(p,edit?.d.ch);return g.ok.length+g.no.length?`<p class="hint"><b>Written by your glossary</b><br>${g.ok.map(x=>'✓ '+esc(x)).join('<br>')}${g.no.length?'<br>'+g.no.map(x=>'✕ '+esc(x)).join('<br>'):''}</p>`:''};
// what an answer must say: the ideas of the key point, and the words each one accepts
const ideaRow=(p,i)=>{if(!p.k)return'';if(!byWords())return`<div data-must="${i}">${mustRow(p,i)}</div>`;if(!Words.up){Words.load().then(()=>{const e=$(`[data-ideas="${i}"]`);if(e&&edit)e.innerHTML=ideaRow({...edit.d.pts[i],k:$('#k'+i)?.value||p.k},i)},()=>{});return'<p class="hint">Opening the dictionaries…</p>'}
  const I=Ideas.ideas(p.k,p),L=I.filter(d=>!d.off&&(d.eq.length||Words.near(d.x.k).length));return I.length?`<p class="hint">The program looks for the dark ideas, in any words. Tap one that is not needed.</p><div class="must">${I.map(d=>`<button data-a="idea" data-i="${i}" data-f="${esc(d.f)}" aria-pressed="${!d.off}">${esc(d.t)}</button>`).join('')}</div>${L.length?`<details class="one"><summary>The words each idea accepts</summary><ul class="known">${L.map(d=>`<li><b>${esc(d.t)}</b> ${d.eq.map(w=>`<span class="tag">${esc(w)} <button data-a="eqOff" data-i="${i}" data-f="${esc(d.f)}" data-w="${esc(w)}" aria-label="Remove ${esc(w)}">✕</button></span>`).join(' ')}<p class="hint">${esc(Words.near(d.x.k).join(', '))}</p><div class="addsay"><input data-eqin="${esc(d.f)}" data-i="${i}" aria-label="Another word for ${esc(d.t)}" placeholder="Another word"><button class="soft" data-a="eqOn" data-i="${i}" data-f="${esc(d.f)}">Add</button></div></li>`).join('')}</ul></details>`:''}`:''};
const redrawIdeas=i=>{const e=$(`[data-ideas="${i}"]`),o=e.querySelector('details')?.open;e.innerHTML=ideaRow(edit.d.pts[i],+i);if(o&&e.querySelector('details'))e.querySelector('details').open=true};
// the wordings a point learned or was given; a sentence that is not really this point can leave from here
const knownBox=(p,i)=>{const S=p.say||[],T=p.trap||[],g=autoList(p),li=(t,f,j,mv)=>`<li><span>${esc(t)}${p.from?.[plain(t)]?` <small class="hint">from ${out(p.from[plain(t)].u,esc(p.from[plain(t)].w))}</small>`:''}</span><span class="row">${mv?`<button class="soft" data-a="sayMove" data-i="${i}" data-j="${j}">Move to additional information</button>`:''}<button class="soft" data-a="sayDrop" data-i="${i}" data-f="${f}" data-j="${j}">Delete</button></span></li>`;
  return`<summary>Other correct definitions${S.length?` (${S.length})`:''}</summary><div><p class="hint">Any one of them earns this point.</p>${S.length?`<ul class="known">${S.map((t,j)=>li(t,'say',j,1)).join('')}</ul>`:''}<div class="addsay"><input id="n${i}" aria-label="Another correct definition"><button class="soft" data-a="sayAdd" data-i="${i}">Add</button></div><div data-find="${i}">${findBox(i)}</div>${T.length?`<p class="hint">Refused, because they are mistakes</p><ul class="known">${T.map((t,j)=>li(t,'trap',j)).join('')}</ul>`:''}${g?chipsOf(p.k)+g:''}</div>`};
const drawKnown=(i,p)=>{const e=$(`[data-known="${i}"]`),h=knownBox(p,i);e.innerHTML=h;e.hidden=!h};
const pointActions={
  idea:b=>{readEd();const p=edit.d.pts[b.dataset.i],f=b.dataset.f,on=b.getAttribute('aria-pressed')==='true';p.off=on?[...new Set([...(p.off||[]),f])]:(p.off||[]).filter(x=>x!==f);p.on=on?(p.on||[]).filter(x=>x!==f):[...new Set([...(p.on||[]),f])];redrawIdeas(b.dataset.i)},
  eqOn:b=>{const e=$(`[data-eqin="${CSS.escape(b.dataset.f)}"][data-i="${b.dataset.i}"]`),w=e.value.trim().toLowerCase();if(!w)return e.focus();readEd();const p=edit.d.pts[b.dataset.i];p.eq={...(p.eq||{}),[b.dataset.f]:[...new Set([...(p.eq?.[b.dataset.f]||[]),Words.flat(w)])]};redrawIdeas(b.dataset.i)},
  eqOff:b=>{readEd();const p=edit.d.pts[b.dataset.i],L=(p.eq?.[b.dataset.f]||[]).filter(x=>x!==b.dataset.w);p.eq={...p.eq,[b.dataset.f]:L};if(!L.length)delete p.eq[b.dataset.f];redrawIdeas(b.dataset.i)},
  sayAdd:b=>{const i=b.dataset.i;if(!$('#n'+i).value.trim())return $('#n'+i).focus();readEd();drawKnown(i,edit.d.pts[i]);$('#n'+i).focus()},
  sayDrop:b=>{readEd();const p=edit.d.pts[b.dataset.i];p[b.dataset.f].splice(+b.dataset.j,1);drawKnown(b.dataset.i,p)},
  sayMove:b=>{readEd();const i=+b.dataset.i,t=edit.d.pts[i].say[b.dataset.j];edit.d.pts=withAside(edit.d.pts,i,t);const y=scrollY;render();scrollTo(0,y);toast('Moved to additional information. Save the question to keep it.')},
  ptAside:b=>{readEd();const i=+b.dataset.i,[p]=edit.d.pts.splice(i,1),at=Math.max(0,i-1);if(p.k)edit.d.pts=withAside(edit.d.pts,at,p.k,p);const y=scrollY;render();scrollTo(0,y);toast(`Moved under point ${at+1}. Save the question to keep it.`)}
};
/* ---------- definitions from the websites of a category ---------- */
const sitesOf=c=>chain(c).reverse().map(k=>D.chapters[k].sites).find(L=>L?.length)||Look.DEFAULT,sitesFor=c=>Look.list(sitesOf(c));
// fd: the search that is open in a question, {i, q, hits, bad, busy, paste}
let fd=null;
const opening=h=>(h.i||h.s).split('\n')[0],readHere=(h,w,c)=>h.u&&Look.inApp(h.u)?`<button class="soft" data-a="rdPage" data-u="${esc(h.u)}" data-w="${esc(w)}" data-c="${esc(c||'')}">Read the whole page here</button>`:'';
const hitRow=(h,j,a,label)=>`<div class="hit"><p>${esc(opening(h))}</p><p class="hint">${h.u?out(h.u,esc(h.w)):esc(h.w)}${h.pos?', '+esc(h.pos):''}</p><div class="row"><button class="soft" data-a="${a}" data-j="${j}">${label}</button>${readHere(h,fd?.q||'',edit?.d.ch)}</div></div>`;
const opens=(S,q)=>{const L=S.filter(s=>!Look.reads(s)&&s.at);return L.length?`<p class="hint" style="margin-top:12px">These do not let apps read them. Open one, copy the definition or the whole page, and paste it below.</p><div class="row">${L.map(s=>`<button class="soft" data-a="siteOpen" data-k="${esc(s.k)}">${esc(s.name)} ↗</button>`).join('')}</div>`:''};
const findBox=i=>{const o=fd&&fd.i===+i,c=edit?.d.ch||ch;if(!o)return`<button class="soft" data-a="fOpen" data-i="${i}">Find definitions on my websites</button>`;const S=sitesFor(c);
  return`<div class="pt"><label for="fq">Word to look up<input id="fq" value="${esc(fd.q)}"></label><p class="hint">${esc(D.chapters[c]?.name||'')}: ${S.map(s=>esc(s.name)).join(', ')}</p><div class="row"><button class="go" data-a="fGo">Search them all</button><button class="soft" data-a="fOff">Close</button></div><div role="status">${fd.busy?'<p class="hint">Searching…</p>':fd.hits&&!fd.hits.length?'<p class="hint">Nothing found. Try another word.</p>':''}${(fd.bad||[]).map(b=>`<p class="hint">${esc(b)}</p>`).join('')}</div>${(fd.hits||[]).map((h,j)=>hitRow(h,j,'fPick','Accept this definition too')).join('')}${opens(S,fd.q)}
<label for="fp">Copied text<textarea id="fp" rows="2" placeholder="Paste a definition, or a whole page">${esc(fd.paste||'')}</textarea></label><div class="row"><button class="soft" data-a="fPaste">Read what I pasted</button></div></div>`};
const drawFind=()=>{const e=fd&&$(`[data-find="${fd.i}"]`);if(e)e.innerHTML=findBox(fd.i)},keepFind=()=>{if(fd&&$('#fq')){fd.q=$('#fq').value.trim();fd.paste=$('#fp').value}};
const findActions={
  fOpen:b=>{readEd();const was=fd;fd={i:+b.dataset.i,q:Ideas.topic(edit.d.q)||was?.q||'',hits:null};if(was)document.querySelectorAll('[data-find]').forEach(e=>e.innerHTML=findBox(e.dataset.find));drawFind();if(fd.q)findActions.fGo();else $('#fq').focus()},
  fOff:()=>{const i=fd.i;fd=null;$(`[data-find="${i}"]`).innerHTML=findBox(i)},
  fGo:async()=>{keepFind();const f=fd;if(!f.q)return toast('Write the word first.');f.busy=true;f.hits=null;f.bad=[];drawFind();const c=$('#et')?.value||edit.d.ch,{hits,bad}=await Look.all(sitesFor(c),f.q,D.chapters[c]?.name);if(fd!==f)return;keepFind();Object.assign(f,{busy:false,hits,bad});drawFind()},
  siteOpen:b=>{keepFind();if(lk)keepLook();const q=fd?.q||lk?.q,s=sitesFor(fd?($('#et')?.value||edit.d.ch):lk.ctx).find(x=>x.k===b.dataset.k);if(!q)return toast('Write the word first.');open(s.at(q),'_blank','noopener,noreferrer');if(fd)fd.last={w:s.name,u:s.at(q)};if(lk)lk.last={w:s.name,u:s.list?'':s.at(q)}},
  fPaste:()=>{keepFind();if(!fd.paste.trim())return toast('Paste the text first.');const L=Look.paste(fd.paste,fd.q);if(!L.length)return toast('No sentence of this text defines “'+fd.q+'”. Paste only the definition.');if(L.length===1&&fd.paste.length<=420){const d={t:L[0],...(fd.last||{})};fd.paste='';return addDef(d)}fd.hits=[...L.map(s=>({s,w:fd.last?.w||'Copied text',u:fd.last?.u||''})),...(fd.hits||[])];fd.paste='';drawFind()},
  fPick:b=>{keepFind();const h=fd.hits[b.dataset.j];fd.hits.splice(+b.dataset.j,1);addDef({t:h.s,w:h.w,u:h.u})}};
function addDef(d){readEd();const i=fd.i;edit.d.pts[i]=accept(edit.d.pts[i],d);const o=$(`[data-known="${i}"]`).open;drawKnown(i,edit.d.pts[i]);$(`[data-known="${i}"]`).open=o;toast('Accepted as another correct definition. Save the question to keep it.')}
// the websites of a category: as many as you like, yours included
function siteForm(c){const here=D.chapters[c].sites,L=sitesOf(c),has=k=>L.includes(k),own=L.filter(x=>typeof x==='object'),up=chain(c).slice(0,-1).reverse().find(k=>D.chapters[k].sites?.length),G={};for(const[k,s]of Object.entries(Look.SITES))(G[s.f]||=[]).push([k,s]);
  return`<div class="form" id="sites"><h3>Websites of ${esc(D.chapters[c].name)}</h3><p class="hint">Definitions are looked up on all the ticked ones. ${here?'':up?`For now they come from ${esc(D.chapters[up].name)}.`:'These are the usual ones.'} The pages inside this one use them too, unless you choose others there.</p>${Object.entries(G).map(([f,X])=>`<div><b>${f}</b>${X.map(([k,s])=>`<label class="row site"><input type="checkbox" data-site="${k}" ${has(k)?'checked':''}><span>${esc(s.label||s.name)} <small>${s.key?'read by the app with a free key':s.api||s.read?'read by the app':'opens in a tab, then copy and paste'}</small></span></label>`).join('')}</div>`).join('')}<div><b>Your own</b>${own.map(x=>`<label class="row site"><input type="checkbox" data-site="${esc(JSON.stringify(x))}" checked><span>${esc(x.n)} <small>opens in a tab, then copy and paste</small></span></label>`).join('')}<div class="addsay" style="margin-top:8px"><input id="ns" type="url" inputmode="url" autocapitalize="off" placeholder="Any website, for example khanacademy.org" aria-label="Address of a website"><button class="soft" data-a="siteAdd">Add</button></div></div>
<details ${Look.key.get()?'':has('mw')?'open':''}><summary>Key for Merriam-Webster</summary><p class="hint">Free for personal use, up to 1,000 look-ups a day. ${out('https://dictionaryapi.com/register/index','Ask for one')} and choose the Collegiate Dictionary. The key stays on this device.</p><label for="mk">Key<input id="mk" type="password" autocomplete="off" value="${esc(Look.key.get())}"></label></details><div class="row"><button class="go" data-a="siteSave">Save</button>${here?'<button class="soft" data-a="siteReset">Use the usual ones</button>':''}<button class="soft" data-a="catOff">Cancel</button></div></div>`}
const tickedSites=()=>[...document.querySelectorAll('[data-site]:checked')].map(e=>e.dataset.site[0]==='{'?JSON.parse(e.dataset.site):e.dataset.site);
const siteActions={
  sitesOn:()=>{catEdit='sites';render();$('#sites').scrollIntoView({block:'nearest'})},
  siteAdd:()=>{const x=Look.add($('#ns').value);if(!x)return toast('Write an address, like khanacademy.org.');const L=tickedSites();$('#ns').value='';if(typeof x==='string'){const e=$(`[data-site="${x}"]`);e.checked=true;return toast(Look.SITES[x].name+' is ticked.')}if(!L.some(y=>y.h===x.h))$('#ns').parentElement.insertAdjacentHTML('beforebegin',`<label class="row site"><input type="checkbox" data-site="${esc(JSON.stringify(x))}" checked><span>${esc(x.n)} <small>opens in a tab, then copy and paste</small></span></label>`)},
  siteSave:async()=>{if($('#ns').value.trim())siteActions.siteAdd();const L=tickedSites();if(!L.length)return toast('Tick at least one.');Look.key.set($('#mk').value.trim());await put('chapters',ch,{...D.chapters[ch],sites:L});catEdit=null;render();toast('Saved. '+plural(L.length,'website')+' for '+D.chapters[ch].name+'.')},
  siteReset:async()=>{const{sites,...d}=D.chapters[ch];await put('chapters',ch,d);catEdit=null;render();toast('Back to the usual websites.')}};
function words(){const L=Object.entries(D.terms).sort((a,b)=>a[1].name.localeCompare(b[1].name)),e=gl.edit,bare=L.filter(x=>!senses(x[1]).some(s=>s.def)).length,un=L.filter(x=>!x[1].src?.length).length;
  if(pv)return pageScreen();
  if(lk?.queue)return linkRun();
  if(gl.doc)return docView();
  if(e)return shell(`<h2>${e.id?'Edit word':'New word'}</h2><div class="form"><label for="tn">Word<input id="tn" value="${esc(e.d.name)}"></label>${senseForm(e.d)}
<label for="ts">Same as <small>one per line, French or English; end with * to accept every ending, like accelerat*</small><textarea id="ts" rows="5">${esc((e.d.syn||[]).join('\n'))}</textarea></label>
<label for="tf">Facts about it <small>one short sentence per line, for example: A client asks for services. The program follows them when it marks</small><textarea id="tf" rows="3">${esc((e.d.facts||[]).join('\n'))}</textarea></label>
<label for="tx">Never mix up with <small>one word per line; a new word is added to the glossary</small><textarea id="tx" rows="3">${esc(e.x)}</textarea></label>
<div class="pt" id="look">${lookBox()}</div>
<div class="row"><button class="go" data-a="wSave">Save word</button><button class="soft" data-a="wOff">Cancel</button>${e.id?`<button class="soft" data-a="wDel" data-k="${e.id}">Delete</button>`:''}</div></div>`);
  return`<div class="band"><div class="in head"><h1>Glossary</h1><p style="max-width:62ch">Write each word once, and every question uses it. Synonyms count as the same word. Words you must not mix up are never taken for each other.</p><details id="trial" ${gl.open?'open':''}><summary>Try two sentences</summary><div class="form"><div><label for="gt1">First<input id="gt1" value="${esc(gl.a)}"></label><div id="go1"></div></div><div><label for="gt2">Second<input id="gt2" value="${esc(gl.b)}"></label><div id="go2"></div></div><p id="gout" role="status"></p></div></details></div></div>
<div class="band"><div class="in stack"><section class="sheet"><h2 id="gn">Your ${L.length} words</h2><div class="row" style="margin:14px 0"><input id="gs" value="${esc(gl.s)}" placeholder="Search a word" aria-label="Search a word" style="flex:1 1 180px;width:auto"><select id="gc" aria-label="Category" style="flex:1 1 180px;width:auto"><option value="">All categories</option>${opts(gl.c)}<option value="-" ${gl.c==='-'?'selected':''}>No category</option></select></div>
${gl.sel?selBar():`<div class="row" style="margin-bottom:14px"><button class="go" data-a="wNew">Add a word</button><button class="soft" data-a="docPick">Read a document</button>${L.length?'<button class="soft" data-a="selOn">Select</button>':''}<input type="file" id="docf" accept="${Doc.KINDS}" hidden></div>`}${bare&&!gl.sel?`<p class="warn" style="margin-bottom:14px">${bare} ${bare>1?'words have':'word has'} no meaning yet. Writing it yourself is already studying.</p>`:''}${un&&L.length&&!gl.sel?`<div class="row" style="margin-bottom:14px"><button class="soft" data-a="lRun">Link my words to a website, one by one</button><span class="hint">${L.length-un} of ${L.length} linked</span></div>`:''}
${L.map(([id,t])=>{const n=Gloss.twins(id).map(Gloss.name);const M=senses(t);return`<div class="term${gl.sel?' pickable':''}" data-t="${esc([t.name,...(t.syn||[]),...M.flatMap(m=>[m.def,m.ex]),...(t.src||[]).map(s=>s.w)].join(' ').toLowerCase())}" data-c="${M.map(m=>inCat(m.x)||'-').join(' ')}">${gl.sel?`<input type="checkbox" data-sel="${id}" ${gl.sel.has(id)?'checked':''} aria-label="Select ${esc(t.name)}">`:''}<div><h3>${esc(t.name)}</h3>${M.map(m=>senseView(t,m)).join('')}${t.syn?.length?`<p class="hint">Same as ${esc(t.syn.join(', '))}</p>`:''}${(t.facts||[]).map(f=>`<p class="hint">${esc(f)}</p>`).join('')}${n.length?`<p class="ne">Never mix up with ${esc(n.join(', '))}</p>`:''}${(t.src||[]).map((x,j)=>srcView(x,id,j)).join('')}${keptFor(t.name).map(keptView).join('')}</div>${gl.sel?'':`<div class="row"><button class="soft" data-a="rdOpen" data-w="${esc(t.name)}" data-c="${inCat(senses(t)[0].x)}" aria-label="Read about ${esc(t.name)}">Read</button><button class="soft" data-a="wEdit" data-k="${id}" aria-label="Edit ${esc(t.name)}">Edit</button><button class="soft" data-a="wDel" data-k="${id}" aria-label="Delete ${esc(t.name)}">Delete</button></div>`}</div>`}).join('')||'<p class="hint">No words yet.</p>'}</section>${otherPages()}${keptDocs()}</div></div>`}
function sift(){const v=$('#gs')?.value.trim().toLowerCase()||'';gl.s=v;const C=D.chapters[gl.c]?under(gl.c):null,all=V.querySelectorAll('[data-t]');let n=0;all.forEach(e=>{const c=e.dataset.c.split(' ').filter(Boolean),ok=e.dataset.t.includes(v)&&(gl.c==='-'?c.includes('-'):!C||c.some(x=>C.includes(x)));e.hidden=!ok;n+=ok});const h=$('#gn');if(h)h.textContent=n===all.length?`Your ${n} words`:`${n} of your ${all.length} words`}
function tryWords(){const a=$('#gt1'),b=$('#gt2');if(!a)return;gl.a=a.value;gl.b=b.value;$('#go1').innerHTML=chipsOf(gl.a)||'<p class="hint">No word from your glossary here.</p>';$('#go2').innerHTML=chipsOf(gl.b)||'<p class="hint">No word from your glossary here.</p>';
  const A=Gloss.find(gl.a),B=Gloss.find(gl.b),c=Gloss.clash(A,B),o=$('#gout');o.className=c?'warn':'hint';o.textContent=c?`Different: ${c[0].toLowerCase()} and ${c[1].toLowerCase()} must not be mixed up.`:A.size&&A.size===B.size&&[...A].every(x=>B.has(x))?'Same words, so the meaning engine decides how close they are.':'Nothing forbidden here, so the meaning engine decides how close they are.';sift()}
// saves a word; the words it must not be mixed up with are found, or created without a meaning
async function saveWord(id,d,twins){id=id||uid();await put('terms',id,{...d,not:[]});const N=[];
  for(const n of twins){let k=Gloss.byName(n);if(!k){k=uid();await put('terms',k,{name:n[0].toUpperCase()+n.slice(1),def:'',syn:[],not:[]})}if(k!==id&&!N.includes(k))N.push(k)}
  for(const[k,t]of Object.entries(D.terms))if(k!==id&&(t.not||[]).includes(id)&&!N.includes(k))await put('terms',k,{...t,not:t.not.filter(x=>x!==id)});
  await put('terms',id,{...d,not:N});return id}
// words coming from a course: a word you already have only gains synonyms
async function addWords(L,cat=''){const ids=[];for(const w of L){const k=Gloss.byName(w.name);if(k){const t=D.terms[k],more=w.syn.filter(s=>!Gloss.byName(s));if(more.length||!t.def&&w.def||!t.ex&&w.ex)await put('terms',k,{...t,def:t.def||w.def,...(t.ex||!w.ex?{}:{ex:w.ex}),syn:[...(t.syn||[]),...more]});ids.push([k,w])}else{const id=uid();await put('terms',id,{name:w.name,def:w.def,syn:w.syn,not:[],...(cat?{x:cat}:{}),...(w.ex?{ex:w.ex}:{})});ids.push([id,w])}}
  for(const[id,w]of ids){const t=D.terms[id],N=[...new Set([...(t.not||[]),...w.not.map(Gloss.byName).filter(k=>k&&k!==id)])];if(N.length!==(t.not||[]).length)await put('terms',id,{...t,not:N})}}
const wordActions={
  wNew:()=>{gl.edit={id:'',d:{name:'',def:'',syn:[],x:D.chapters[gl.c]?gl.c:''},x:''};lk=newLook('',{});render();scrollTo(0,0);$('#tn').focus()},
  wEdit:b=>{const k=b.dataset.k;gl.edit={id:k,d:D.terms[k],x:Gloss.twins(k).map(Gloss.name).join('\n')};lk=newLook(k,D.terms[k]);render();scrollTo(0,0)},wOff:()=>{gl.edit=lk=null;render()},
  wSave:async()=>{const L=s=>$(s).value.split('\n').map(x=>x.trim()).filter(Boolean),name=$('#tn').value.trim(),e=gl.edit;if(!name)return toast('Write the word first.');const k=Gloss.byName(name);if(k&&k!==e.id)return toast(`“${D.terms[k].name}” already covers this word. Edit that one.`);
    readWord();const w=e.d,more=(w.more||[]).filter(m=>m.def||m.ex),d={name,def:w.def,syn:w.syn,...(w.x?{x:w.x}:{}),...(w.ex?{ex:w.ex}:{}),...(more.length?{more}:{}),...(lk.src.length?{src:lk.src}:{}),...(w.facts?.length?{facts:w.facts}:{})},tw=L('#tx');gl.edit=lk=null;gl.s='';if(gl.c)gl.c='';await saveWord(e.id,d,tw);render();toast('Saved. Every question uses it now.')},
  wDel:async b=>{const k=b.dataset.k;gl.edit=lk=null;await trash([['terms',k]],'Word');render()}
};

/* ---------- meanings: a word can have one for each category, with an example ---------- */
// the first meaning is on the word itself {def, x: category, ex: example}; the others are in "more"
const senses=t=>[{def:t?.def||'',x:t?.x||'',ex:t?.ex||''},...(t?.more||[])],inCat=x=>D.chapters[x]?x:'';
const fits=(S,c)=>{for(const k of chain(c).reverse()){const s=S.find(s=>s.x===k);if(s)return s}return S.find(s=>!inCat(s.x))};
const senseFor=(t,c)=>{const S=senses(t);return fits(S,c)||S[0]};
// for marking: a single meaning is used everywhere; with several, only the one that fits
const defFor=(t,c)=>{const S=senses(t);return S.length===1?S[0].def:fits(S,c)?.def||''};
// the example, with the word in bold
const exView=(t,ex)=>{if(!ex)return'';const F=[t.name,...(t.syn||[])].map(f=>f.replace('*','')).filter(f=>f.length>1||f===t.name).sort((a,b)=>b.length-a.length).map(f=>f.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')),m=F.length&&new RegExp(`(?<![\\p{L}\\p{N}])(?:${F.join('|')})(?:s|x)?(?![\\p{L}\\p{N}])`,'iu').exec(ex);return`<p class="ex">${m?esc(ex.slice(0,m.index))+'<b>'+esc(m[0])+'</b>'+esc(ex.slice(m.index+m[0].length)):esc(ex)}</p>`};
const senseView=(t,m)=>`<div class="sense"><p>${m.def?esc(m.def):'<i>No meaning yet</i>'}${inCat(m.x)?` <span class="tag">${esc(pathOf(m.x))}</span>`:''}</p>${exView(t,m.ex)}</div>`;
const senseForm=d=>{const S=senses(d);return`${S.map((m,i)=>{const n=i||'';return`<div class="pt" data-sense="${i}"><label for="td${n}">What it means <small>in your own words, one short sentence first</small><textarea id="td${n}" rows="3">${esc(m.def)}</textarea></label><label for="tc${n}">Category<select id="tc${n}"><option value="">Everywhere</option>${opts(m.x)}</select></label><label for="te${n}">Example in context <small>a sentence where you use the word</small><textarea id="te${n}" rows="2">${esc(m.ex)}</textarea></label>${S.length>1?`<button class="soft" data-a="mDel" data-i="${i}">Remove this meaning</button>`:''}</div>`}).join('')}<div><button class="soft" data-a="mNew">Add another meaning</button></div>`};
// keeps what is typed before the form is drawn again
function readWord(){const L=s=>$(s).value.split('\n').map(x=>x.trim()).filter(Boolean),S=[...V.querySelectorAll('[data-sense]')].map((_,i)=>{const n=i||'';return{def:$('#td'+n).value.trim(),x:$('#tc'+n).value,ex:$('#te'+n).value.trim()}}),e=gl.edit;e.d={...e.d,name:$('#tn').value.trim(),syn:L('#ts'),facts:L('#tf'),...S[0],more:S.slice(1)};e.x=$('#tx').value;keepLook()}

/* ---------- several words at once ---------- */
const selBar=()=>`<div class="selbar"><b id="selN">${gl.sel.size} selected</b><button class="soft" data-a="selAll">Select all shown</button><select id="gmove" aria-label="Put the selected words in a category"><option value="?">Put in a category</option>${opts()}<option value="">No category</option></select><button class="soft" data-a="selDel">Delete</button><button class="go" data-a="selOff">Done</button></div>`;
const selCount=()=>{const e=$('#selN');if(e)e.textContent=gl.sel.size+' selected'};
async function moveWords(x){const L=[...gl.sel].filter(k=>D.terms[k]);if(x==='?')return;if(!L.length){$('#gmove').value='?';return toast('Select some words first.')}for(const k of L){const{x:_,...t}=D.terms[k];await put('terms',k,x?{...t,x}:t)}gl.sel=new Set;render();toast(`${plural(L.length,'word')} ${x?'now in '+D.chapters[x].name:'without a category'}.`)}

/* ---------- the page of a document, to check with your own eyes ---------- */
// pv: {name, file, B, n: page or part asked for, s: the sentence, word, set: what to do when the page was wrong, y: scroll to come back to}
let pv=null;
const unitOf=n=>/\.pptx$/i.test(n)?'slide':'page',unitUp=u=>u[0].toUpperCase()+u.slice(1);
// "Page 7", and the number printed on it when that is another one
const pageName=(p,u,labels)=>p?`${unitUp(u)} ${p}${labels?.[p-1]&&labels[p-1]!==String(p)?`, numbered ${labels[p-1]}`:''}`:'';
// documents kept on this device only: 'docs' lists them, 'doc:name' holds each file
const docList=async()=>(await cache.get('docs'))||[],docKey=n=>'doc:'+n;
let kept_=null;const loadKept=async()=>{kept_=new Map((await docList()).map(d=>[d.name,d]));return kept_};loadKept().then(()=>{if(view==='words'&&!gl.edit&&!gl.doc&&!lk&&!pv&&!typing())render()});
async function keepDoc(f){if(!await cache.set(docKey(f.name),f))return false;const L=(await docList()).filter(d=>d.name!==f.name);L.push({name:f.name,size:f.size,at:Date.now()});await cache.set('docs',L);await loadKept();return true}
async function dropDoc(n){await cache.del(docKey(n));await cache.set('docs',(await docList()).filter(d=>d.name!==n));await loadKept()}
const sizeOf=b=>b>1e6?(b/1e6).toFixed(1)+' MB':Math.max(1,Math.round(b/1e3))+' KB';
const keptDocs=()=>kept_?.size?`<section class="sheet"><h2>Documents on this device</h2><p class="hint">Kept so that you can open their pages. They are never synced or sent.</p>${[...kept_.values()].map(d=>`<div class="term"><div><h3>${esc(d.name)}</h3><p class="hint">${sizeOf(d.size)}</p></div><div class="row"><button class="soft" data-a="pvDoc" data-n="${esc(d.name)}">Open</button><button class="soft" data-a="pvDrop" data-n="${esc(d.name)}">Delete</button></div></div>`).join('')}</section>`:'';
const pageBtn=(s,k,i)=>`<button class="soft" data-a="pvSrc" data-k="${k}" data-i="${i}">Open ${s.n?`the ${/slide/.test(s.n)?'slide':'page'}`:'the document'}</button>`;

function openPv(o){pv={z:1,...o,y:scrollY};history.pushState({v:'page',pg},'');render();scrollTo(0,0)}
function closePv(){const y=pv.y;pv.pdf?.destroy?.();pv=null;render();scrollTo(0,y)}
function pageScreen(){const v=pv,back='<button class="soft" data-a="pvOff">Back</button>';
  if(!v.file&&!v.B)return shell(`<div class="row">${back}</div><h2 style="margin-top:8px">${esc(v.name)}</h2><p style="margin:14px 0">${v.wait?'Opening the document.':'This document is not on this device. Documents are not synced. Choose it once here, and its pages can be opened from now on.'}</p>${v.s?`<q class="read">${esc(v.s)}</q>`:''}${v.wait?'':`<div class="row" style="margin-top:14px"><button class="go" data-a="pvPick">Choose the document</button></div>`}<input type="file" id="pvf" accept="${Doc.KINDS}" hidden>`);
  queueMicrotask(()=>{if(pv===v)drawPv()});
  return shell(`<div class="row">${back}</div><h2 style="margin-top:8px">${esc(v.word||v.name)}</h2>${v.word?`<p class="hint">${esc(v.name)}</p>`:''}${v.s?`<q class="read">${esc(v.s)}</q>`:''}<p id="pvmsg" role="status" class="hint">Opening the page…</p>
<div class="selbar pvbar"><button class="soft" data-a="pvGo" data-d="-1" aria-label="Previous">‹</button><label class="pvn"><span id="pvu">Page</span> <input id="pvp" inputmode="numeric" aria-label="Page number"> <span id="pvt"></span></label><button class="soft" data-a="pvGo" data-d="1" aria-label="Next">›</button><button class="soft" data-a="pvZoom" aria-label="Zoom">Zoom</button><span id="pvset"></span></div>
<div id="pvbox" class="pvbox"></div>`)}
const pvSay=(m,ok)=>{const e=$('#pvmsg');if(e){e.textContent=m;e.className=ok===false?'warn':'hint'}};
// the first time: finds the page where the sentence really is, starting from the one that was noted
async function findPv(v){const want=Math.min(Math.max(v.n||1,1),v.total);if(!v.s){v.p=want;return}
  const order=[want,want+1,want-1,want+2,want-2];for(let i=1;i<=v.total;i++)if(!order.includes(i))order.push(i);let best=null;
  for(const p of order){if(p<1||p>v.total)continue;if(pv!==v)return;const T=v.pdf?(await Doc.pageItems(await v.pdf.getPage(p))).map(i=>i.str):v.parts[p-1].map(b=>b.t),{part}=Doc.locate(T,v.s);if(part>(best?.part||0))best={p,part};if(part>.95)break;if(order.indexOf(p)===4&&best?.part>.5)break}
  v.p=best&&best.part>.3?best.p:want;v.found=best?.part>.3;v.right=v.p}
async function drawPv(){const v=pv,box=$('#pvbox');if(!box)return;const me=v.job=(v.job||0)+1;
  try{if(!v.pdf&&!v.parts){if(v.file&&await Doc.isPdf(v.file)){v.pdf=await Doc.openPdf(v.file);v.total=v.pdf.numPages;v.u='page'}else{v.B||=await Doc.read(v.file);v.parts=Doc.partsOf(v.B);v.total=v.parts.length;v.u=v.B.some(b=>b.p)?unitOf(v.name):'part'}if(pv!==v)return v.pdf?.destroy?.();await findPv(v)}
    if(pv!==v||v.job!==me)return;$('#pvp').value=v.p;$('#pvu').textContent=unitUp(v.u);$('#pvt').textContent=`of ${v.total}${v.labels?.[v.p-1]&&v.labels[v.p-1]!==String(v.p)?`, numbered ${v.labels[v.p-1]}`:''}`;
    const moved=v.n&&v.right&&v.right!==v.n&&v.u!=='part';$('#pvset').innerHTML=v.set&&v.u!=='part'&&v.p!==v.n?`<button class="go" data-a="pvSet">Use ${v.u} ${v.p} for this definition</button>`:'';
    V.querySelector('.pvbar').hidden=v.total<2&&!v.pdf;let marks=0;
    if(v.pdf){const pg=await v.pdf.getPage(v.p),W=Math.max(280,box.clientWidth)*v.z,one=pg.getViewport({scale:1}),vp=pg.getViewport({scale:W/one.width}),dpr=Math.min(window.devicePixelRatio||1,2,Math.sqrt(15e6/(vp.width*vp.height))),c=document.createElement('canvas'),wrap=document.createElement('div');
      c.width=Math.floor(vp.width*dpr);c.height=Math.floor(vp.height*dpr);c.style.width=vp.width+'px';c.style.height=vp.height+'px';c.setAttribute('role','img');c.setAttribute('aria-label',`Page ${v.p} of ${v.name}`);wrap.className='pvpage';wrap.style.width=vp.width+'px';wrap.append(c);
      v.task?.cancel?.();v.task=pg.render({canvas:c,viewport:vp,transform:dpr!==1?[dpr,0,0,dpr,0,0]:null});
      const items=await Doc.pageItems(pg),{R}=v.s?Doc.locate(items.map(i=>i.str),v.s):{R:[]};
      for(const r of R){const it=items[r.i],h=Math.hypot(it.transform[2],it.transform[3])||10,L=it.str.length||1,x=it.transform[4],y=it.transform[5],m=vp.transform,at=(X,Y)=>[m[0]*X+m[2]*Y+m[4],m[1]*X+m[3]*Y+m[5]],[x0,y0]=at(x+it.width*r.a/L,y-h*.25),[x1,y1]=at(x+it.width*r.b/L,y+h*.9),d=document.createElement('div');d.className='pvhit';Object.assign(d.style,{left:Math.min(x0,x1)+'px',top:Math.min(y0,y1)+'px',width:Math.abs(x1-x0)+'px',height:Math.abs(y1-y0)+'px'});wrap.append(d);marks++}
      try{await v.task.promise}catch(e){if(e?.name==='RenderingCancelledException')return;throw e}if(pv!==v||v.job!==me)return;box.replaceChildren(wrap)}
    else{const L=v.parts[v.p-1],{R}=v.s?Doc.locate(L.map(b=>b.t),v.s):{R:[]};marks=R.length;box.innerHTML=`<div class="pvtext">${L.map((b,i)=>{const r=R.find(x=>x.i===i),t=r?esc(b.t.slice(0,r.a))+'<mark>'+esc(b.t.slice(r.a,r.b))+'</mark>'+esc(b.t.slice(r.b)):esc(b.t);return b.head?`<h3>${t}</h3>`:`<p>${t}</p>`}).join('')||'<p class="hint">Nothing written here.</p>'}</div>`}
    if(!v.s)pvSay('');else if(marks)pvSay(moved&&v.p===v.right?`The sentence is on ${v.u} ${v.p}, not on ${v.u} ${v.n}.`:v.u==='part'?'The sentence is marked below.':`The sentence is marked on this ${v.u}.`);else pvSay(v.found?`The sentence is on ${v.u} ${v.right}.`:'I did not find this exact sentence in the document. Look for it with the arrows.',!!v.found);
    const m=box.querySelector('.pvhit,mark');if(m){const t=m.getBoundingClientRect().top+scrollY;scrollTo(0,Math.max(0,t-innerHeight*.4));if(v.z>1)box.scrollLeft=Math.max(0,m.offsetLeft-box.clientWidth*.2)}}
  catch(e){if(pv!==v)return;if(typeof e!=='string')console.error(e);pvSay(typeof e==='string'?e:'This page could not be shown.',false)}}
const pvTo=p=>{const v=pv;if(!v?.total)return;const q=Math.min(Math.max(p,1),v.total);if(q===v.p){$('#pvp').value=v.p;return}v.p=q;drawPv()};
const pageActions={
  pvOff:()=>history.back(),pvGo:b=>pvTo(pv.p+ +b.dataset.d),pvPick:()=>$('#pvf').click(),
  pvZoom:()=>{pv.z=pv.z>=2.5?1:pv.z+.75;drawPv()},
  pvSet:async()=>{const v=pv;await v.set(v.p);v.n=v.p;$('#pvset').innerHTML='';pvSay(`Saved: ${v.u} ${v.p}.`)},
  pvRow:b=>{const d=gl.doc,i=+b.dataset.i,x=d.L[i];openPv({name:d.name,file:d.file,B:d.B,labels:d.B.labels,n:x.p,s:x.s,word:x.name,set:p=>{x.p=p}})},
  pvHit:b=>{const d=gl.doc,h=d.hits[b.dataset.j];openPv({name:d.name,file:d.file,B:d.B,labels:d.B.labels,n:h.p,s:h.s})},
  pvSrc:async b=>{const k=b.dataset.k,i=+b.dataset.i,t=D.terms[k],s=t?.src?.[i];if(!s)return;const n=+(/(\d+)\s*$/.exec(s.n||'')||[])[1]||0;openPv({name:s.w,n,s:s.s,word:t.name,wait:true,set:async p=>{const t=D.terms[k];await put('terms',k,{...t,src:t.src.map((y,j)=>j===i?{...y,n:(/^\D+/.exec(y.n||'')?.[0]||unitOf(y.w)+' ')+p}:y)})}});const v=pv,f=await cache.get(docKey(s.w));if(pv!==v)return;v.wait=false;v.file=f||null;render()},
  pvDoc:async b=>{const f=await cache.get(docKey(b.dataset.n));if(!f)return toast('This document is no longer on this device.');openPv({name:b.dataset.n,file:f,n:1})},
  pvDrop:async b=>{if(!sure(b,'Delete it?'))return;await dropDoc(b.dataset.n);render();toast('Deleted from this device. The words stay.')}
};
// the same document again, chosen by hand
async function pvFile(f){const v=pv;if(!v)return;if(f.name!==v.name&&!await Doc.isPdf(f)&&!/\.(docx|pptx|xlsx|txt|md|csv|tsv|html?)$/i.test(f.name))return toast('This kind of file cannot be read here.');v.file=f;if(f.name===v.name)await keepDoc(f);if(pv===v)render()}

/* ---------- searching in a document ---------- */
function searchDoc(d,q){d.S||=d.B.flatMap(b=>(b.cells?[b.cells.filter(Boolean).join(': ')]:Doc.sentences(b.t)).map(s=>({s,p:b.cells?b.p:Doc.pageAt(b,s),f:Doc.flat(s)}))).filter(x=>/\p{L}/u.test(x.s));
  const k=Gloss.byName(q),forms=[...new Set([q,...(k?[D.terms[k].name,...(D.terms[k].syn||[])]:[])].map(x=>Doc.flat(x.replace('*','').trim())).filter(x=>x.length>1))];if(!forms.length)return[];
  // a short word must be a whole word, a longer one can be the beginning of one
  const re=new RegExp(`(?<![\\p{L}\\p{N}])(?:${forms.map(f=>f.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+(f.length<4?'(?![\\p{L}\\p{N}])':'')).join('|')})`,'u');let L=d.S.filter(x=>re.test(x.f));
  if(!L.length&&/\s/.test(q)){const w=Doc.flat(q).split(/\s+/).filter(x=>x.length>2);if(w.length>1)L=d.S.filter(x=>w.every(y=>x.f.includes(y)))}return L}
const markWord=(s,q)=>{const{R,part}=Doc.locate([s],q);return part===1&&R[0]?esc(s.slice(0,R[0].a))+'<mark>'+esc(s.slice(R[0].a,R[0].b))+'</mark>'+esc(s.slice(R[0].b)):esc(s)};
const docHits=()=>{const d=gl.doc,q=(d.q||'').trim();if(q.length<2){d.hits=null;return''}const H=d.hits=searchDoc(d,q),n=d.L.filter(x=>rowHas(x,q)).length,P=[...new Set(H.map(h=>h.p).filter(Boolean))],show=d.more?300:12;
  return`<p><b>${n?plural(n,'definition'):'No definition'}</b> and <b>${H.length?plural(H.length,'sentence'):'no sentence'}</b> with “${esc(q)}”${P.length?`, on ${d.unit}${P.length>1?'s':''} ${P.slice(0,12).join(', ')}${P.length>12?' and more':''}`:''}.</p>${H.length?`<details ${n?'':'open'} id="dsin"><summary>In the text</summary><div style="margin-left:0">${H.slice(0,show).map((h,j)=>`<div class="hit"><p>${markWord(h.s,q)}</p><div class="row">${h.p?`<span class="hint">${pageName(h.p,d.unit,d.B.labels)}</span>`:''}<button class="soft" data-a="pvHit" data-j="${j}">Open ${h.p?'the '+d.unit:'the document'}</button><button class="soft" data-a="docMake" data-j="${j}">Make a definition</button></div></div>`).join('')}${H.length>show?`<button class="soft" data-a="docMore">Show ${H.length-show} more</button>`:''}</div></details>`:''}`};
const rowHas=(x,q)=>{const f=Doc.flat(q.trim());return Doc.flat([x.name,x.def,x.s,...x.syn,x.fr?.name||''].join(' ')).includes(f)};
function siftDoc(){const d=gl.doc,o=$('#dsout');if(!o)return;const q=(d.q||'').trim(),open=$('#dsin')?.open;o.innerHTML=docHits();if(open&&$('#dsin'))$('#dsin').open=true;V.querySelectorAll('.drow').forEach(e=>{e.hidden=q.length>1&&!rowHas(d.L[e.dataset.r],q)});const l=$('#dless');if(l&&q.length>1&&[...l.querySelectorAll('.drow')].some(e=>!e.hidden))l.open=true}
Object.assign(pageActions,{docMore:()=>{gl.doc.more=true;siftDoc();if($('#dsin'))$('#dsin').open=true},
  docMake:b=>{const d=gl.doc,h=d.hits[b.dataset.j],q=d.q.trim(),name=q[0].toUpperCase()+q.slice(1),have=Gloss.byName(q),x={name,def:h.s,syn:[],s:h.s.length>420?h.s.slice(0,420)+'…':h.s,p:h.p,sure:true,ex:'',have:have||null,on:true,edit:true};x.how=howFor(x);d.L.unshift(x);d.q='';d.hits=null;render();const e=V.querySelector('[data-df="def"][data-i="0"]');if(e){e.closest('.drow').scrollIntoView({block:'center'});e.focus({preventScroll:true})}toast('Shorten it to its meaning, then tick Add.')}});

/* ---------- definitions read in a document ---------- */
// how a word you already have is completed: "fill" its empty meaning, "src" keep yours and add the source, "more" add a meaning, "swap" replace yours
const howFor=x=>{const t=D.terms[x.have];if(!t)return'new';if(!senses(t).some(s=>s.def))return'fill';return senses(t).some(s=>s.x===gl.doc.ctx)||!gl.doc.ctx?'src':'more'};
async function readDoc(f){const me=gl.doc={name:f.name,file:f,q:'',keep:true,msg:'Opening the document.',L:null,ctx:D.chapters[gl.c]?gl.c:chain(ch)[0]||''};gl.sel=null;render();
  try{const B=await Doc.read(f,m=>{me.msg=m;const e=$('#docmsg');if(e)e.textContent=m});if(gl.doc!==me)return;me.unit=/\.pptx$/i.test(f.name)?'slide':'page';me.text=B.map(b=>b.t).join('\n');me.cut=B.cut;me.B=B;me.fr=Words.isFr(me.text.slice(0,40000));me.L=Doc.defs(B).map(x=>({...x,have:Gloss.byName(x.name)||x.syn.map(Gloss.byName).find(Boolean)||null}));for(const x of me.L){x.how=howFor(x);x.old=!!D.terms[x.have]?.src?.some(s=>s.f&&s.w===f.name&&s.s===x.s);x.on=x.sure&&!x.old}}
  catch(e){if(gl.doc!==me)return;if(typeof e!=='string')console.error(e);me.err=typeof e==='string'?e:'This document could not be read. Try saving it as a PDF.'}
  if(view==='words')render();
  // asked afterwards: a browser may be slow to say if it can translate, and the document must not wait for it
  if(me.fr&&me.L&&await Tongue.can()==='unavailable'&&gl.doc===me&&!me.tr&&!me.full){me.tr={no:Tongue.NO};const e=V.querySelector('.tongue');if(e)e.outerHTML=frBox(me)}}
const docOn=()=>gl.doc.L.filter(x=>x.on&&x.name.trim()&&x.def.trim()).length,docCount=()=>{const n=docOn(),e=$('#docn');if(e){e.textContent=`Add ${plural(n,'word')}`;e.disabled=!n}};
function docRow(x,i){const t=D.terms[x.have],f=k=>`data-df="${k}" data-i="${i}"`;return`<div class="drow" data-r="${i}"><input type="checkbox" data-dw="${i}" ${x.on?'checked':''} aria-label="Keep ${esc(x.name)}"><div>${x.edit?`<div class="form" style="margin-top:0"><label>Word<input ${f('name')} value="${esc(x.name)}"></label><label>What it means<textarea ${f('def')} class="grow" rows="2">${esc(x.def)}</textarea></label><label>Example in context<textarea ${f('ex')} class="grow" rows="2">${esc(x.ex)}</textarea></label></div>`:`<h3>${esc(x.name)}</h3><p>${esc(x.def)}</p>${exView(x,x.ex)}`}
<p class="hint">${[esc(pageName(x.p,gl.doc.unit,gl.doc.B.labels)),x.syn.length?'also '+x.syn.map(esc).join(', '):'',x.old?'already added':''].filter(Boolean).join(', ')}</p>${t&&!x.old?`<label class="how">You already have “${esc(t.name)}”<select data-dh="${i}">${(x.how==='fill'?[['fill','Fill in its meaning']]:[['src','Keep my meaning, add this source'],['more','Add this as another meaning'],['swap','Replace my meaning']]).map(([k,n])=>`<option value="${k}" ${k===x.how?'selected':''}>${n}</option>`).join('')}</select></label>`:''}<button class="soft" data-a="pvRow" data-i="${i}" aria-label="Open the place of ${esc(x.name)} in the document">${x.p?`Open ${gl.doc.unit} ${x.p}`:'Open in the document'}</button><button class="soft" data-a="dEdit" data-i="${i}">${x.edit?'Done':'Edit'}</button></div></div>`}
// French documents: the definitions, or the whole text, in English
const inFr=t=>Words.isFr('le '+t),baseName=n=>n.replace(/\.[a-z0-9]+$/i,'');
const askGoogle='<p>Google Translate can translate a whole file. The file is then sent to Google. '+`<a href="https://translate.google.com/?sl=fr&tl=en&op=docs" target="_blank" rel="noopener noreferrer">Open Google Translate ↗</a></p><p>Save the English file, and open it here with “Read a document”.</p>`;
function frBox(d){const t=d.tr||{};if(!d.fr)return'';if(t.no)return`<div class="tongue"><p><b>${esc(t.no)}</b> Chrome or Edge on a computer can, without sending your text anywhere.</p>${askGoogle}</div>`;
  return`<div class="tongue"><p>${t.on?'The definitions are now in English. The French words are kept beside them, so an answer in French still counts.':'This document is in French. You can keep it that way: answers in both languages are marked. Or translate it, on this device.'}</p><p class="hint" id="trmsg" role="status">${esc(t.msg||'')}</p><div class="row">${d.L.length?t.on?'<button class="soft" data-a="trBack">Back to French</button>':`<button class="go" data-a="trDefs" ${t.busy?'disabled':''}>Translate the definitions</button>`:''}<button class="soft" data-a="trAll">${d.full?'Go on reading in English':'Read the whole document in English'}</button></div></div>`}
const trSay=(d,m)=>{(d.tr||={}).msg=m;const e=$('#trmsg');if(e)e.textContent=m};
async function trDefs(d){const t=d.tr={busy:true,msg:'Opening the translator.'};render();const say=m=>gl.doc===d&&trSay(d,m),to=async x=>x&&inFr(x)?await Tongue.text(x,say):x;
  try{const N=[];for(const[i,x]of d.L.entries()){if(gl.doc!==d)return;const name=(await to(x.name)).replace(/^["“«\s]+|["”».\s]+$/g,''),def=await to(x.def),ex=await to(x.ex);N.push({name:name||x.name,def,ex});say(`Translated ${i+1} of ${plural(d.L.length,'definition')}.`)}
    if(gl.doc!==d)return;d.L.forEach((x,i)=>{const n=N[i];x.fr={name:x.name,def:x.def,ex:x.ex,syn:x.syn,have:x.have,how:x.how};Object.assign(x,n);if(plain(x.fr.name)!==plain(n.name))x.syn=[...new Set([...x.syn,x.fr.name])];x.have=x.fr.have||Gloss.byName(n.name)||null;x.how=howFor(x)});d.tr={on:true}}
  catch(e){if(typeof e!=='string')console.warn(e);if(gl.doc!==d)return;const w=Tongue.why(e);d.tr=w===Tongue.NO?{no:w}:{msg:w}}
  if(gl.doc===d&&view==='words'&&!d.reading)render()}
// the whole text, paragraph by paragraph, while you read
async function trAll(d){const f=d.full||={L:d.B.filter(b=>b.t.trim()).map(b=>({t:b.t,h:b.head,p:b.p,en:inFr(b.t)?null:b.t})),both:false};const was=f.busy;d.reading=f.busy=true;if(!was)f.err='';render();scrollTo(0,0);if(was)return;
  const say=m=>{f.msg=m;const e=$('#trmsg');if(e&&gl.doc===d&&d.reading)e.textContent=m},left=()=>f.L.filter(x=>x.en==null).length;
  try{for(const[i,x]of f.L.entries()){if(x.en!=null)continue;if(gl.doc!==d||f.stop)break;x.en=await Tongue.text(x.t,say);const e=V.querySelector(`[data-fb="${i}"]`);if(e&&gl.doc===d)e.outerHTML=fullRow(f,x,i);const n=left();say(n?`Translated ${f.L.length-n} of ${plural(f.L.length,'paragraph')}.`:'')}}
  catch(e){if(typeof e!=='string')console.warn(e);f.err=Tongue.why(e)}
  f.busy=false;if(!left())Tongue.close();if(gl.doc===d&&d.reading){const y=scrollY;render();scrollTo(0,y)}}
const fullRow=(f,x,i)=>{const G=x.h?'h3':'p';return`<div data-fb="${i}" class="full${x.en==null?' wait':''}">${x.en==null?`<${G} lang="fr">${esc(x.t)}</${G}>`:`<${G}>${esc(x.en)}</${G}>${f.both&&x.en!==x.t?`<p class="hint" lang="fr">${esc(x.t)}</p>`:''}`}</div>`};
function fullView(d){const f=d.full,left=f.L.filter(x=>x.en==null).length;
  return shell(`<div class="row"><button class="soft" data-a="trClose">Back to the definitions</button></div><h2 style="margin-top:8px">${esc(d.name)}</h2><p class="hint">Translated from French on this device. A translation can be wrong, so check the technical words with the French.</p>
<p class="hint" id="trmsg" role="status">${esc(f.err?'':f.msg||'')}</p>${f.err?`<div class="tongue"><p><b>${esc(f.err)}</b></p>${f.err===Tongue.NO?`<p>Chrome or Edge on a computer can, without sending your text anywhere.</p>${askGoogle}`:''}</div>`:''}
<div class="row" style="margin-top:12px"><button class="soft" data-a="trBoth" aria-pressed="${f.both}">${f.both?'Hide the French':'Show the French too'}</button>${f.busy?'<button class="soft" data-a="trStop">Stop</button>':left&&f.err!==Tongue.NO?'<button class="go" data-a="trAll">Go on</button>':''}${left<f.L.length&&!f.busy?'<button class="soft" data-a="trSave">Save the translation</button>':''}</div>
<div style="margin-top:18px">${f.L.map((x,i)=>fullRow(f,x,i)).join('')}</div>`)}
const trFile=d=>`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(baseName(d.name))}</title><style>body{max-width:42rem;margin:2rem auto;padding:0 1rem;font:1.05rem/1.6 Georgia,serif}[lang=fr]{color:#666}</style></head><body><h1>${esc(baseName(d.name))}</h1>\n${d.full.L.map(x=>{const G=x.h?'h2':'p';return x.en==null?`<${G} lang="fr">${esc(x.t)}</${G}>`:`<${G}>${esc(x.en)}</${G}>${d.full.both&&x.en!==x.t?`\n<p lang="fr">${esc(x.t)}</p>`:''}`}).join('\n')}\n</body></html>`;
const tongueActions={trDefs:()=>{trDefs(gl.doc)},trAll:()=>{const d=gl.doc;if(d.full)d.full.stop=false;trAll(d)},trClose:()=>{gl.doc.reading=false;render();scrollTo(0,0)},trStop:()=>{gl.doc.full.stop=true},
  trBoth:()=>{const f=gl.doc.full;f.both=!f.both;const y=scrollY;render();scrollTo(0,y)},
  trBack:()=>{const d=gl.doc;for(const x of d.L)if(x.fr){Object.assign(x,x.fr);x.fr=null}d.tr=null;render()},
  trSave:()=>{const d=gl.doc,a=document.createElement('a');a.href=URL.createObjectURL(new Blob([trFile(d)],{type:'text/html'}));a.download=baseName(d.name)+' in English.html';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9000);toast('Saved in your downloads.')}};
function docView(){const d=gl.doc;if(d.reading&&d.full)return fullView(d);if(d.err)return shell(`<h2>${esc(d.name)}</h2><p style="margin:14px 0">${esc(d.err)}</p><div class="row"><button class="go" data-a="docPick">Choose another document</button><button class="soft" data-a="docOff">Back to the glossary</button></div><input type="file" id="docf" accept="${Doc.KINDS}" hidden>`);
  if(!d.L)return shell(`<h2>${esc(d.name)}</h2><p class="status" id="docmsg" role="status">${esc(d.msg)}</p><div class="row" style="margin-top:14px"><button class="soft" data-a="docOff">Cancel</button></div>`);
  if(d.q)queueMicrotask(siftDoc);const S=d.L.map((x,i)=>[x,i]),sure=S.filter(([x])=>x.sure),less=S.filter(([x])=>!x.sure),n=docOn();
  return shell(`<h2>${d.L.length?`${plural(d.L.length,'definition')} found`:'No definition found'}</h2><p class="hint">In ${esc(d.name)}, read on this device and never sent anywhere.${d.cut?' Only the first 600 pages were read.':''}</p>
${frBox(d)}
<label for="ds" style="margin-top:18px">Search in this document<input id="ds" type="search" value="${esc(d.q||'')}" placeholder="A word or a few words" autocomplete="off"></label><div id="dsout" class="dsout" role="status"></div>
${d.L.length?`<label for="dc" style="margin-top:18px">Category of these definitions<select id="dc"><option value="">Everywhere</option>${opts(d.ctx)}</select></label>
<div style="margin-top:18px">${sure.map(([x,i])=>docRow(x,i)).join('')}</div>${less.length?`<details id="dless" ${sure.length?'':'open'}><summary>Less certain (${less.length})</summary><div style="margin-left:0">${less.map(([x,i])=>docRow(x,i)).join('')}</div></details>`:''}
<label class="check1"><input type="checkbox" id="dk" ${d.keep?'checked':''}><span>Keep the document on this device, to open its pages later</span></label>
<div class="selbar foot"><button class="go" id="docn" data-a="docAdd" ${n?'':'disabled'}>Add ${plural(n,'word')}</button><button class="soft" data-a="docAll">${S.every(([x])=>x.on||x.old)?'Untick all':'Tick all'}</button><button class="soft" data-a="docOff">Cancel</button></div>`:`<div class="row" style="margin-top:14px"><button class="soft" data-a="docOff">Back to the glossary</button></div>`}
<details><summary>A definition is missing?</summary><p>The app recognises sentences like “A server is a…”, “Server: a…”, “… is called a server”, tables, and words in bold. For the others, Claude can read the text for you.</p><div class="row" style="margin-top:10px"><button class="soft" data-a="docAsk">Copy the text for Claude</button></div></details>`)}
const wordsAsk=`Below is the text of a document. List the technical words it defines or explains, for my glossary. For each: "name", "def" (its meaning in one simple sentence, faithful to the text), "syn" (words that mean the same, in French and English), "ex" (one short sentence that uses the word in the context of this text), "not" (names of other words in your list that students mix up with it).
Reply with only this JSON: {"questions":[],"words":[{"name":"","def":"","syn":[""],"ex":"","not":[""]}]}

The text:
`;
const glossActions={
  mNew:()=>{readWord();gl.edit.d.more.push({def:'',x:'',ex:''});render();$('#td'+gl.edit.d.more.length).focus()},
  mDel:b=>{readWord();const S=senses(gl.edit.d);S.splice(+b.dataset.i,1);Object.assign(gl.edit.d,S[0],{more:S.slice(1)});render()},
  selOn:()=>{gl.sel=new Set;render()},selOff:()=>{gl.sel=null;render()},
  selAll:()=>{const L=[...V.querySelectorAll('[data-sel]')].filter(e=>!e.closest('[data-t]').hidden),all=L.every(e=>e.checked);L.forEach(e=>{e.checked=!all;all?gl.sel.delete(e.dataset.sel):gl.sel.add(e.dataset.sel)});selCount()},
  selDel:async b=>{const L=[...gl.sel].filter(k=>D.terms[k]);if(!L.length)return toast('Select some words first.');if(!sure(b,`Delete ${plural(L.length,'word')}?`))return;gl.sel=null;await trash(L.map(k=>['terms',k]),plural(L.length,'word'));render()},
  docPick:()=>$('#docf').click(),docOff:()=>{gl.doc=null;render()},dEdit:b=>{const x=gl.doc.L[b.dataset.i];x.edit=!x.edit;render()},
  docAll:()=>{const L=gl.doc.L.filter(x=>!x.old),on=!L.every(x=>x.on);L.forEach(x=>x.on=on);render()},
  docAsk:async()=>{if(await copy(wordsAsk+gl.doc.text.slice(0,120000)))toast('Copied. Paste it in Claude, then bring the answer to “Make questions from your course”, under Questions.')},
  docAdd:async()=>{const d=gl.doc,L=d.L.filter(x=>x.on&&x.name.trim()&&x.def.trim());gl.doc=null;gl.c=d.ctx;gl.s='';const kept=d.keep&&d.file?await keepDoc(d.file):true;
    for(const x of L){const src={w:d.name,n:x.p?d.unit+' '+x.p:'',s:x.s,x:d.ctx,f:1},def=x.def.trim(),ex=x.ex.trim(),at={def,x:d.ctx,ex},t=D.terms[x.have]||null,id=t?x.have:uid();
      if(!t){await put('terms',id,{name:x.name.trim(),syn:x.syn.filter(s=>!Gloss.byName(s)),not:[],...at,src:[src]});continue}
      const base={...t,src:[...(t.src||[]),src]};await put('terms',id,x.how==='more'?{...base,more:[...(t.more||[]),at]}:x.how==='src'?{...base,...(t.ex||!ex?{}:{ex})}:{...base,def,x:d.ctx||t.x||'',ex:ex||t.ex||''})}
    render();toast(`${plural(L.length,'word')} added or completed.${kept?'':' There was no room to keep the document.'}`)}
};

/* ---------- definitions on websites ---------- */
// a link: {u: address, w: site, n: page, s: its first sentence when it may be shown, x: the category where it applies, or '' for everywhere}
// '*' searches every website of the category at once
const OTHER={k:'other',name:'Another site'},siteFor=()=>'*',siteOf=(k,c)=>k==='other'?OTHER:sitesFor(c).find(s=>s.k===k)||Look.list([k])[0];
const newLook=(id,t,ctx=chain(ch)[0]||'')=>({id,name:t.name||'',syn:(t.syn||[]).filter(s=>!s.includes('*')&&/\p{L}{2}/u.test(s)),src:structuredClone(t.src||[]),ctx,site:siteFor(ctx),q:t.name||'',u:'',hits:null,msg:'',n:0});
const out=(u,h)=>`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${h}</a>`;
const where=s=>D.chapters[s.x]?pathOf(s.x):'';
const srcName=s=>esc(s.w)+(s.n&&s.n.toLowerCase()!==s.w.toLowerCase()?': '+esc(s.n):'');
const free=u=>/\.(?:wikipedia|wiktionary)\.org$/.test(new URL(u).hostname);
const quote=s=>s.f?`<p>${esc(s.s)}</p>`:s.s?`<p>${esc(s.s)}</p>${Look.safe(s.u)?`<p class="hint">Text from ${out(s.u,esc(Look.site(s.u)))}${free(s.u)?', '+out('https://creativecommons.org/licenses/by-sa/4.0/','CC BY-SA 4.0'):''}</p>`:''}`:'';
const srcView=(s,k,i)=>{const c=where(s),tag=c?` <span class="hint">in ${esc(c)}</span>`:'';if(s.f)return`<details class="src"><summary><span>${srcName(s)}${tag}</span></summary><p>${esc(s.s)}</p>${k&&D.terms[k]?`<div class="row">${pageBtn(s,k,i)}</div>`:''}</details>`;const u=Look.safe(s.u);if(!u)return'';return s.s?`<details class="src"><summary><span>${srcName(s)}${tag}</span></summary>${quote(s)}</details>`:`<p class="src">${out(u,srcName(s)+' ↗')}${tag}</p>`};
// the links of the closest category win, then those that apply everywhere, then any other
const srcFor=(t,c)=>{const L=t?.src||[];for(const k of chain(c).reverse()){const H=L.filter(s=>s.x===k);if(H.length)return H}const E=L.filter(s=>!D.chapters[s.x]);return E.length?E:L};
const meaningOf=(id,c)=>{const t=D.terms[id];if(!t)return'';const S=srcFor(t,c);const m=senseFor(t,c);return m.def||m.ex||S.length?`<div class="mean"><b>${esc(t.name)}</b> ${esc(m.def)}${exView(t,m.ex)}${S.map(srcView).join('')}</div>`:''};
function wordsOf(q){const ids=[...new Set(q.pts.flatMap(p=>[...Gloss.find(p.k)]))],h=ids.map(i=>meaningOf(i,q.ch)).join('');return h?`<details><summary>The words of this question</summary>${h}</details>`:''}
function lookBox(){const l=lk,S=sitesFor(l.ctx),all=l.site==='*',s=all?{}:siteOf(l.site,l.ctx)||(l.site='*',{}),read=l.site==='*'||Look.reads(s),q=l.q;
  const linked=l.src.map((x,i)=>`<div class="hit"><p>${x.f?'<b>'+srcName(x)+'</b>':out(x.u,srcName(x)+' ↗')}</p>${quote(x)}<label>Used in<select data-lx="${i}"><option value="">Everywhere</option>${opts(x.x)}</select></label><div class="row">${x.s&&!l.queue?`<button class="soft" data-a="lUse" data-i="${i}">Use as my meaning</button>`:''}<button class="soft" data-a="lDrop" data-i="${i}">Remove link</button></div></div>`).join('');
  const find=read?`<div class="row"><input id="lq" value="${esc(q)}" aria-label="Word to look up" placeholder="Word to look up" style="flex:1 1 180px;width:auto"><button class="soft" data-a="lFind">Search</button></div>`:
   `${s.at?`<div class="row"><input id="lq" value="${esc(q)}" aria-label="Word to look up" placeholder="Word to look up" style="flex:1 1 180px;width:auto"><button class="soft" data-a="lOpen">Open ${esc(s.name)} ↗</button></div>`:''}
<label for="lu">Address of the page <small>${s.list?'choose the page there, copy its address, and paste it here':s.at?'already filled in; if you end up on another page, paste its address instead':'open the page you like, copy its address, and paste it here'}</small><input id="lu" type="url" inputmode="url" value="${esc(l.u)}" placeholder="https://"></label><label for="lp">Its definition <small>optional; copy the sentence, or the whole page, and paste it here</small><textarea id="lp" rows="2">${esc(l.p||'')}</textarea></label><div class="row"><button class="soft" data-a="lAdd">Link this page</button></div>`;
  const more=[...new Set([l.name,...l.syn])].filter(w=>w&&w.toLowerCase()!==q.toLowerCase()).slice(0,6);
  return`<div><b>Definition on a website</b><p class="hint">Choose the site and the category it is for. One word can have a different page in each category.</p></div>${linked}${linked?'<div class="hit"><b>Add another page</b></div>':''}
<label for="lc">Category<select id="lc"><option value="">Everywhere</option>${opts(l.ctx)}</select></label>
<div><b style="font-size:15px">Site</b><div class="seg" role="group" aria-label="Site">${[{k:'*',name:'All of them'},...S,...Look.list(Object.keys(Look.SITES)).filter(x=>!S.some(y=>y.k===x.k)&&(l.more||x.k===l.site)),OTHER].map(x=>`<button data-a="lSite" data-k="${esc(x.k)}" aria-pressed="${x.k===l.site}">${esc(x.label||x.name)}</button>`).join('')}${l.more?'':'<button data-a="lMore">More sites</button>'}</div><p class="hint" style="margin-top:6px">“All of them” searches the websites of ${l.ctx?esc(D.chapters[l.ctx]?.name||''):'every category'}. Choose them in Questions, under “Websites for definitions”.</p></div>
${find}${l.site==='*'?opens(S,q):''}${read||s.at?more.length?`<div class="row tries"><span class="hint">Or try</span>${more.map(w=>`<button class="soft" data-a="lTry" data-k="${esc(w)}">${esc(w)}</button>`).join('')}</div>`:'':''}
<div role="status">${l.msg?`<p class="hint">${esc(l.msg)}</p>`:''}</div>${(l.hits||[]).map((h,i)=>`<div class="hit"><p><b>${esc(h.n)}</b> <small class="hint">${esc(h.w)}${h.pos?', '+esc(h.pos):''}</small></p><p>${esc(opening(h))}</p><div class="row"><button class="go" data-a="lPick" data-i="${i}">Link this one</button>${readHere(h,l.name||l.q,l.ctx)}<span>${out(h.u,'Read the page ↗')}</span></div></div>`).join('')}`}
const canRead=()=>lk.site==='*'||Look.reads(siteOf(lk.site,lk.ctx)||{});
const drawLook=()=>{const e=$('#look');if(e&&lk)e.innerHTML=lookBox()};
const keepLook=()=>{if($('#lp'))lk.p=$('#lp').value;if($('#lq'))lk.q=$('#lq').value.trim();if($('#lu'))lk.u=$('#lu').value.trim();if(!lk.q)lk.q=($('#tn')?.value||'').trim()};
const setSite=k=>{lk.site=k;lk.hits=null;lk.msg='';const s=siteOf(k,lk.ctx)||{};lk.u=s.at&&!s.list&&lk.q?s.at(lk.q):''};
async function findIt(){const l=lk,n=++l.n;if(!l.q)return toast('Write the word first.');
  l.hits=null;l.msg='Searching '+(l.site==='*'?sitesFor(l.ctx).filter(Look.reads).map(x=>x.name).join(', '):siteOf(l.site,l.ctx).name)+'.';drawLook();
  try{const{hits:H,bad}=await Look.all(l.site==='*'?sitesFor(l.ctx):[siteOf(l.site,l.ctx)],l.q,D.chapters[l.ctx]?.name);if(lk!==l||l.n!==n)return;l.hits=H.filter(h=>!l.src.some(s=>s.u===h.u&&s.x===l.ctx));l.msg=[l.hits.length?'':H.length?'That page is already linked.':bad.length?'':'Nothing found. Try another word, or another site.',...bad].filter(Boolean).join(' ')}
  catch(e){if(lk!==l||l.n!==n)return;l.msg=typeof e==='string'?e:'That did not work. Try again.'}
  keepLook();drawLook()}
// remembers the site you chose for this category
async function addLink(s){const l=lk;l.src=[...l.src.filter(x=>!(x.u===s.u&&x.x===l.ctx)),{...s,x:l.ctx}];l.hits=null;l.u=l.p='';l.msg='';
  if(l.queue){const t=D.terms[l.id];if(t)await put('terms',l.id,{...t,src:l.src});l.done++;return nextWord()}
  drawLook();toast('Linked. Save the word to keep it.')}
function nextWord(){const Q=lk.queue,done=lk.done,i=lk.i+1,ctx=lk.ctx,id=Q.slice(i).find(k=>D.terms[k]);if(!id){lk=null;render();return toast(done?`${done} ${done>1?'words':'word'} linked.`:'No word linked.')}
  const site=lk.site;lk={...newLook(id,D.terms[id],ctx),site,queue:Q,i:Q.indexOf(id),done};setSite(site);render();scrollTo(0,0);if(site==='*'||Look.reads(siteOf(site,lk.ctx)||{}))findIt()}
function linkRun(){const t=D.terms[lk.id],n=lk.queue.length;return shell(`<p class="hint">Word ${lk.i+1} of ${n}</p><div class="bar"><i style="width:${lk.i/n*100}%"></i></div><h2>${esc(t?.name)}</h2><p style="margin-top:6px">${t?.def?esc(t.def):'<i>No meaning yet</i>'}</p><div class="pt" id="look" style="margin-top:14px">${lookBox()}</div><div class="row" style="margin-top:14px"><button class="soft" data-a="lSkip">Skip this word</button><button class="soft" data-a="lStop">Stop here</button></div>`)}
/* ---------- reading a page here, and keeping parts of it ---------- */
// rd: {word, ctx, hits, bad, busy, u, p, page: {u, w, n, secs, on: Set of "part.paragraph", id}, from: where to go back}
const keptText=p=>p.parts.map(s=>`${s.h?`<h4>${esc(s.h)}</h4>`:''}${s.p.map(x=>`<p>${esc(x)}</p>`).join('')}`).join('');
const licence=u=>u&&Look.safe(u)&&free(u)?', '+out('https://creativecommons.org/licenses/by-sa/4.0/','CC BY-SA 4.0'):'';
const keptView=p=>`<details class="src"><summary><span>${esc(p.w)}${p.n&&p.n!==p.w?': '+esc(p.n):''} <span class="hint">${plural(p.parts.reduce((a,s)=>a+s.p.length,0),'part')} kept${D.chapters[p.x]?' for '+esc(pathOf(p.x)):''}</span></span></summary>${p.parts.length?keptText(p):'<p class="hint">Not on this device yet. It arrives with the next sync.</p>'}<p class="hint">${p.u&&Look.safe(p.u)?'Text from '+out(p.u,esc(Look.site(p.u)))+licence(p.u):'Text you copied'}</p><div class="row"><button class="soft" data-a="rdKept" data-k="${p.id}">Change the parts</button><button class="soft" data-a="rdDel" data-k="${p.id}">Delete</button></div></details>`;
// pages kept for words that are not in the glossary
const otherPages=()=>{const L=Object.keys(D.pages).filter(k=>!Gloss.byName(D.pages[k].word));return L.length?`<section class="sheet"><h2>Pages kept for other words</h2>${L.map(k=>`<div class="term"><div><h3>${esc(D.pages[k].word)}</h3>${keptView({...D.pages[k],id:k,parts:D.pages[k].parts||[]})}</div></div>`).join('')}</section>`:''};
function read(){const o=rd;if(!o)return home();if(o.page)return pageView();const S=sitesFor(o.ctx),kept=keptFor(o.word),shut=[...S.filter(s=>!Look.reads(s)&&s.at),...Look.list(Object.keys(Look.SITES)).filter(s=>s.at&&!Look.reads(s)&&!S.some(x=>x.k===s.k))];
  return shell(`<div class="row"><button class="soft" data-a="rdOff">Back</button></div><h2 style="margin-top:8px">${o.word?`Read about “${esc(o.word)}”`:'Read about a word'}</h2><p class="hint">Open a page, choose the parts that matter, and keep them. Your answers are then marked with them too.</p>
<div class="row" style="margin-top:14px"><input id="rq" value="${esc(o.word)}" aria-label="Word" placeholder="Word" style="flex:1 1 180px;width:auto"><select id="rc" aria-label="Category" style="flex:1 1 180px;width:auto"><option value="">Everywhere</option>${opts(o.ctx)}</select><button class="go" data-a="rdGo">Search</button></div>
${kept.length?`<h3 class="gap">Already kept</h3>${kept.map(keptView).join('')}`:''}
<h3 class="gap">Read here</h3><div role="status">${o.busy?'<p class="hint">Searching…</p>':''}${(o.bad||[]).map(b=>`<p class="hint">${esc(b)}</p>`).join('')}${o.hits&&!o.hits.length&&!o.bad?.length?'<p class="hint">Nothing found. Try another word.</p>':''}</div>${(o.hits||[]).map((h,j)=>`<div class="hit"><p><b>${esc(h.n)}</b> <small class="hint">${esc(h.w)}</small></p><p>${esc(opening(h))}</p><div class="row"><button class="soft" data-a="rdHit" data-j="${j}">Read the whole page</button></div></div>`).join('')}
<h3 class="gap">Read on another website</h3><p class="hint">These do not let an app read them. The link opens their page about your word, or a search for it on their website.</p><p class="links">${o.word?shut.map(s=>out(s.at(o.word),esc(s.name)+' ↗')).join(' '):'Write a word first.'}</p>
<div class="form"><label for="ru">Address of the page<input id="ru" type="url" inputmode="url" value="${esc(o.u||'')}" placeholder="https://"></label><label for="rp">Text you copied there <small>a paragraph, or the whole page</small><textarea id="rp" rows="4">${esc(o.p||'')}</textarea></label><div class="row"><button class="go" data-a="rdPaste">Choose the parts</button></div></div>`)}
const partsOn=()=>rd.page.on.size;
function pageView(){const o=rd,g=o.page;if(g.busy)return shell(`<div class="row"><button class="soft" data-a="rdList">Back</button></div><p class="status" role="status">Opening the page…</p>`);if(g.err)return shell(`<div class="row"><button class="soft" data-a="rdList">Back</button></div><p class="warn" role="status">${esc(g.err)}</p>`);
  return shell(`<div class="row"><button class="soft" data-a="rdList">Back</button></div><h2 style="margin-top:8px">${esc(g.n||g.w)}</h2><p class="hint">${g.u?'From '+out(g.u,esc(g.w)+' ↗')+licence(g.u)+'. ':''}Tick what you want to keep for “${esc(o.word)}”.</p>
${g.secs.map((s,i)=>{const n=s.p.filter((_,j)=>g.on.has(i+'.'+j)).length,body=`${s.p.length>1?`<button class="soft" data-a="rdAll" data-i="${i}">${n===s.p.length?'Untick this part':'Tick this whole part'}</button>`:''}${s.p.map((x,j)=>`<label class="para"><input type="checkbox" data-rp="${i}.${j}" ${g.on.has(i+'.'+j)?'checked':''}><span>${esc(x)}</span></label>`).join('')}`;
  return s.h?s.p.length?`<details class="sec l${Math.min(4,s.l)}" data-sec="${i}" ${n||g.open?.has(i)?'open':''}><summary>${esc(s.h)}<span class="hint" data-sn="${i}">${n?plural(n,'part')+' kept':''}</span></summary><div>${body}</div></details>`:`<h3 class="sec l${Math.min(4,s.l)}">${esc(s.h)}</h3>`:`<div class="sec" data-sec="${i}">${body}</div>`}).join('')}
<div class="selbar foot"><button class="go" id="rkeep" data-a="rdKeep">${keepLabel()}</button><select id="rc" aria-label="Category where it applies"><option value="">Everywhere</option>${opts(o.ctx)}</select><button class="soft" data-a="rdList">Cancel</button></div>`)}
const keepLabel=()=>partsOn()?`Keep ${plural(partsOn(),'part')}`:rd.page.id?'Keep nothing':'Tick a part first';
function tickPart(t){const g=rd?.page;if(!g)return;t.checked?g.on.add(t.dataset.rp):g.on.delete(t.dataset.rp);const i=t.dataset.rp.split('.')[0],n=[...g.on].filter(x=>x.startsWith(i+'.')).length,e=$(`[data-sn="${i}"]`);if(e)e.textContent=n?plural(n,'part')+' kept':'';$('#rkeep').textContent=keepLabel()}
function openRead(o){if(gl.edit)readWord();if(edit){readEd();keepFind()}rd={word:'',ctx:'',hits:null,...o,from:{view,res,y:scrollY}};history.pushState({v:'read',pg},'');view='read';render();scrollTo(0,0)}
function closeRead(){const f=rd.from;rd=null;view=f.view;res=f.res;render();scrollTo(0,f.y)}
async function rdSearch(){const o=rd;if(!o.word)return;o.busy=true;o.hits=null;o.bad=[];render();const S=sitesFor(o.ctx).filter(s=>s.api),{hits,bad}=await Look.all(S.length?S:Look.list(['en']),o.word,D.chapters[o.ctx]?.name);if(rd!==o)return;Object.assign(o,{busy:false,hits,bad});if(!o.page&&!typing())render();else if(!o.page){keepRead();render()}}
const keepRead=()=>{if($('#ru'))rd.u=$('#ru').value.trim();if($('#rp'))rd.p=$('#rp').value;if($('#rq'))rd.word=$('#rq').value.trim()};
// opens a page; what you had already kept of it is ticked
async function rdShow(u,old){const o=rd,g=o.page={busy:true,on:new Set};render();scrollTo(0,0);try{const p=await inTime(article(u),'Wikipedia');if(rd!==o||o.page!==g)return;const k=old||keptFor(o.word).find(x=>x.u===p.u),had=new Set((k?.parts||[]).flatMap(s=>s.p));Object.assign(g,p,{busy:false,id:k?.id||null});if(k&&D.chapters[k.x]!==undefined)o.ctx=k.x;g.secs.forEach((s,i)=>s.p.forEach((x,j)=>{if(had.has(x))g.on.add(i+'.'+j)}));if(!k&&g.secs[0]?.p.length&&!g.secs[0].h)g.on.add('0.0')}
  catch(e){if(rd!==o||o.page!==g)return;if(typeof e!=='string')console.error(e);g.busy=false;g.err=typeof e==='string'?e:'This page could not be opened. Try again.'}render();scrollTo(0,0)}
const readActions={
  rdOpen:b=>{openRead({word:b.dataset.w||'',ctx:D.chapters[b.dataset.c]?b.dataset.c:''});return rdSearch()},
  rdPage:b=>{const w=b.dataset.w||gl.edit?.d.name||'';openRead({word:w,ctx:D.chapters[b.dataset.c]?b.dataset.c:'',one:true});return rdShow(b.dataset.u)},
  rdKept:b=>{const k=b.dataset.k,p=D.pages[k];if(!p)return;if(rd)rd.word=p.word;else openRead({word:p.word,ctx:D.chapters[p.x]?p.x:'',one:true});if(p.u&&Look.inApp(p.u))return rdShow(p.u,{...p,id:k,parts:p.parts||[]});const secs=p.parts||[];rd.page={u:p.u,w:p.w,n:p.n,secs,id:k,on:new Set(secs.flatMap((s,i)=>s.p.map((_,j)=>i+'.'+j)))};render();scrollTo(0,0)},
  rdDel:async b=>{await trash([['pages',b.dataset.k]],'Page');render()},
  rdOff:()=>history.back(),rdList:()=>{if(rd.one)return history.back();rd.page=null;render();scrollTo(0,0)},
  rdGo:()=>{keepRead();rd.ctx=$('#rc').value;if(!rd.word)return toast('Write the word first.');return rdSearch()},
  rdHit:b=>{keepRead();return rdShow(rd.hits[b.dataset.j].u)},
  rdPaste:()=>{keepRead();if(!rd.word)return toast('Write the word first.');const u=rd.u?Look.safe(rd.u):'';if(rd.u&&!u)return toast('That address does not look right.');if(u&&Look.inApp(u)&&!rd.p.trim())return rdShow(u);if(!rd.p.trim())return toast('Paste the text you copied.');
    const secs=Look.pasted(rd.p),hit=Look.paste(rd.p,rd.word).slice(0,1);rd.page={u:u||'',w:u?Look.site(u):'Copied text',n:u?Look.title(u):'',secs,id:null,on:new Set(secs[0].p.map((x,j)=>[x,j]).filter(([x])=>secs[0].p.length<4||hit.some(h=>x.includes(h))).map(([,j])=>'0.'+j))};render();scrollTo(0,0)},
  rdAll:b=>{const g=rd.page,i=+b.dataset.i,K=g.secs[i].p.map((_,j)=>i+'.'+j),all=K.every(k=>g.on.has(k));K.forEach(k=>all?g.on.delete(k):g.on.add(k));g.open=new Set([...V.querySelectorAll('details[data-sec][open]')].map(e=>+e.dataset.sec));const y=scrollY;render();scrollTo(0,y)},
  rdKeep:async()=>{const g=rd.page,x=$('#rc').value,parts=g.secs.map((s,i)=>({h:s.h,p:s.p.filter((_,j)=>g.on.has(i+'.'+j))})).filter(s=>s.p.length);if(!parts.length){if(!g.id)return toast('Tick a part first.');await trash([['pages',g.id]],'Page')}else{await put('pages',g.id||uid(),{word:rd.word,x,u:g.u||'',w:g.w,n:g.n||'',parts,at:Date.now()});toast(`Kept for “${rd.word}”. Your next answers are marked with it.`)}
    if(rd.one)return history.back();rd.page=null;rd.p=rd.u='';render();scrollTo(0,0)}
};
const lookActions={
  lSite:b=>{keepLook();setSite(b.dataset.k);drawLook();if(lk.queue&&canRead())findIt()},lFind:()=>{keepLook();findIt()},lMore:()=>{keepLook();lk.more=true;drawLook()},
  lTry:b=>{keepLook();lk.q=b.dataset.k;if(canRead())findIt();else{setSite(lk.site);drawLook()}},
  lOpen:()=>{keepLook();if(!lk.q)return toast('Write the word first.');const s=siteOf(lk.site,lk.ctx),u=s.at(lk.q);open(u,'_blank','noopener,noreferrer');if(!s.list)lk.u=u;drawLook()},
  lPick:async b=>{keepLook();const h=lk.hits[b.dataset.i];await addLink({u:h.u,w:h.w,n:h.n,s:h.s})},
  lAdd:async()=>{keepLook();const u=Look.safe(lk.u);if(!u)return toast('Paste the address of the page first.');let t='';if(lk.p?.trim()){const L=Look.paste(lk.p,lk.q||lk.name);if(!L.length)return toast('No sentence of this text defines the word. Paste only the definition.');t=L[0]}await addLink({u,w:Look.site(u),n:Look.title(u),...(t?{s:t}:{})})},
  lUse:b=>{const s=lk.src[b.dataset.i],m=Look.core(s.s),j=[...V.querySelectorAll('[data-sense] select')].findIndex(e=>e.value===(s.x||'')),t=$('#td'+(j>0?j:'')),had=t.value.trim();t.value=m;t.focus();toast(had&&had!==m?'Put in “What it means”. Cancel keeps your old one.':'Put in “What it means”. Change it to your own words.')},
  lDrop:async b=>{keepLook();lk.src.splice(+b.dataset.i,1);drawLook()},
  lRun:()=>{const ids=Object.entries(D.terms).filter(([,t])=>!t.src?.length).sort((a,b)=>a[1].name.localeCompare(b[1].name)).map(x=>x[0]);if(!ids.length)return;lk={...newLook(ids[0],D.terms[ids[0]]),queue:ids,i:-1,done:0};nextWord()},
  lSkip:()=>{keepLook();nextWord()},lStop:()=>{const n=lk.done;lk=null;render();if(n)toast(`${n} ${n>1?'words':'word'} linked.`)}
};

/* ---------- actions ---------- */
const go=(v,push=true)=>{if(push)history.pushState({v,pg},'');view=v;res=rd=pv=null;qr='';how=false;clearInterval(showHow.t);catEdit=null;render();scrollTo(0,0)};
const warm=()=>{if(byWords())Words.load().catch(()=>{});else if(needsModel(active()))loadEngine().catch(()=>{})};
const openQ=(id,push=true)=>{if(!id)return;cur=id;go('ask',false);if(push)history.pushState({v:'ask',pg,q:id},'');warm()};
const openPage=(k,push=true)=>{pg=D.chapters[k]?k:null;if(pg){ch=pg;LS.set('ch',pg)}go('home',push)};
history.replaceState({v:'home',pg:null},'');
// the back button of the phone or the browser goes back one page
addEventListener('popstate',e=>{const s=e.state;if(rd&&view==='read')return closeRead();if(pv)return closePv();if(!s)return;if(s.v==='read'||s.v==='page')return openPage(s.pg,false);edit=null;offer=null;gl.edit=gl.doc=gl.sel=lk=null;if(s.q&&D.questions[s.q]){pg=D.chapters[s.pg]?s.pg:null;return openQ(s.q,false)}if(s.v==='home'||s.q)return openPage(s.pg,false);pg=D.chapters[s.pg]?s.pg:null;go(s.v,false)});
const sure=(b,t)=>{if(b.classList.contains('arm'))return true;b.classList.add('arm');b.textContent=t;setTimeout(()=>{if(b.isConnected)render()},4000);return false};
const step=(m)=>{busy=m;const s=$('#step');if(s)s.textContent=m};
const keepRun=async d=>{const r=D.run.current,a=[...r.a];a[r.i]=$('#ans').value;await put('run','current',{...r,a,i:r.i+d})};
async function gradeOne(text){const id=cur,at=Date.now();V.querySelectorAll('button').forEach(b=>b.disabled=true);
  const show=(m,rows)=>{if(view!=='ask'||cur!==id)return;if(rows&&rows[0].p[0].s!=null){res={rows,wait:m||'…'};render()}else if(m)say(m)};
  const g=await grade([{id,text,at}],show);if(!g.err)await saveRow(g.rows[0]);if(view==='ask'&&cur===id){res=g;render()}}
async function handIn(){const r=D.run.current;busy='Starting.';render();const at=Date.now();
  const g=await grade(r.q.map((id,i)=>({id,text:r.a[i]||'',at})),m=>m&&step(m));busy='';
  if(g.err){render();return toast('Marking did not work here. Your answers are kept, so try again when you are online.')}
  const pct=pc(mean(g.rows.map(x=>mean(x.p.map(p=>p.v))))),old=exs(r.ch).filter(e=>e.kind===r.kind).map(e=>e.pct),id=uid();
  res={...g,pct,prev:old.length?Math.max(...old):null,id,ch:r.ch,kind:r.kind,at};
  await put('exams',id,exDoc());for(const x of g.rows)await saveRow(x);await del('run','current');view='done';render();scrollTo(0,0)}
const exDoc=()=>({ch:res.ch,kind:res.kind,at:res.at,pct:res.pct,rows:res.rows.map(x=>({q:x.id,text:x.text.slice(0,6000),v:x.p.map(p=>p.v)}))});
async function addCat(parent){const n=$('#newch').value.trim();if(!n)return toast('Write its name first.');const id=uid();await put('chapters',id,{name:n,n:Date.now(),...(parent?{parent}:{})});if(view!=='home'){ch=id;LS.set('ch',id)}render();toast('Added.')}
const A={
  link:async()=>{const m=$('#linkmsg');m.textContent='Checking the repository.';try{await BPA.connect($('#repo').value,$('#key').value);render();toast('Connected.')}catch(e){m.textContent=typeof e==='string'?e:'That did not work. Try again.'}},
  unlink:b=>{if(sure(b,'Tap again to stop')){BPA.disconnect();render()}},syncNow:()=>BPA.sync(),
  qrOn:()=>{qr='on';render();clearTimeout(A.t);A.t=setTimeout(()=>{if(qr){qr='';if(view==='sync')render()}},120000)},qrOff:()=>{qr='';render()},
  take:async()=>{const m=$('#linkmsg');m.textContent='Connecting.';try{await BPA.connect(offer.repo,offer.token);offer=null;go('home');toast('Connected. Your work is here.')}catch(e){m.textContent=typeof e==='string'?e:'That did not work. Try again.'}},leave:()=>{offer=null;go('home')},
  // one click, one install window: the browser's own event first, then its newer install command, then a short wait
  install:async()=>{const e=window.installEvent;if(e){window.installEvent=null;e.prompt();const c=await e.userChoice;if(how)showHow(false);else render();if(c?.outcome==='accepted')toast('Installing Evaluate.');return}
    if(navigator.install){try{await navigator.install();if(how)showHow(false);return toast('Evaluate is installed.')}catch(x){if(x.name==='AbortError')return;console.warn(x)}}
    showHow('onbeforeinstallprompt'in window?'wait':'steps')},howOff:()=>showHow(false),
  undo:async()=>{if(!back)return;const L=back;back=null;for(const[c,id,d]of L)await put(c,id,d);$('#toast').hidden=true;render()},
  save:()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([BPA.backup()],{type:'application/json'}));a.download='evaluate-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9000)},
  ...labActions,...wordActions,...lookActions,...glossActions,...mustActions,...extraActions,...pointActions,...tongueActions,...pageActions,...findActions,...siteActions,...readActions,
  go:b=>{edit=null;offer=null;gl.edit=gl.doc=gl.sel=lk=null;if(b.dataset.k==='home')pg=null;go(b.dataset.k)},pg:b=>{edit=null;openPage(b.dataset.k||null)},pgNew:b=>{ch=pg;view='build';A.edit(b)},ch:b=>{const k=b.dataset.k;ch=k===ch&&D.chapters[k].parent?D.chapters[k].parent:k;LS.set('ch',ch);draft=null;catEdit=null;render()},
  ask:b=>openQ(b.dataset.k),next:()=>openQ(weakest(ch,view==='ask'?cur:null)||cur),again:()=>{res=null;LS.set('d-'+cur,null);render();$('#ans').focus()},
  grade:()=>{const t=$('#ans').value;t.trim()?gradeOne(t):toast('Write something first, even one line.')},giveup:()=>{const r={id:cur,text:$('#ans').value,at:Date.now(),p:D.questions[cur].pts.map(()=>({v:0,s:null}))};res={rows:[r],note:'Read the full answer, then try again in your own words'};saveRow(r);render()},
  did:async b=>{const r=res.rows[b.dataset.n],i=+b.dataset.i,q=D.questions[r.id],t=(r.p[i].said&&(r.p[i].s==null||r.p[i].s>=.35)?r.p[i].said:r.text).slice(0,300);r.p[i].v=1;r.p[i].why='';r.p[i].wrong=false;
    const pts=q.pts.map((p,j)=>j===i?{...p,say:[...(p.say||[]),t],...(p.must?{must:Must.of(p).filter(w=>Must.has(t,w))}:{})}:p);await put('questions',r.id,{...q,pts});await saveRow(r);if(view==='done'){res.pct=pc(mean(res.rows.map(x=>mean(x.p.map(p=>p.v)))));await put('exams',res.id,exDoc())}render();toast('Counted. It will recognise that wording next time.')},
  start:async b=>{const Q=qsOf(ch),n=+b.dataset.k,q=Q.map(i=>[Math.random(),i]).sort((x,y)=>x[0]-y[0]).slice(0,n).map(x=>x[1]);await put('run','current',{ch,kind:n>5?'full':'quick',q,a:q.map(()=>''),i:0,at:Date.now()});go('exam');warm()},
  resume:()=>{go('exam');warm()},drop:async b=>{if(sure(b,'Tap again to drop')){await del('run','current');render()}},
  fwd:async()=>{const r=D.run.current,last=r.i+1>=r.q.length;await keepRun(last?0:1);last?handIn():go('exam')},back:async()=>{await keepRun(-1);go('exam')},pause:async()=>{await keepRun(0);go('home')},
  park:async()=>{const t=$('#park').value.trim();if(!t)return;$('#park').value='';await put('later',uid(),{text:t,at:Date.now(),done:false,from:view==='ask'?D.questions[cur].q:''});if(view==='later')render();toast('Parked. Keep going.')},
  dell:async b=>{await trash([['later',b.dataset.k]],'Note');render()},delx:async b=>{await trash([['exams',b.dataset.k]],'Exam');render()},delr:async()=>{await trash([['results',edit.id]],'Score');readEd();render()},
  addch:()=>addCat(null),addsub:()=>addCat(ch),catOn:()=>{catEdit=true;render();$('#cn').focus()},catOff:()=>{catEdit=null;render()},
  catSave:async()=>{const n=$('#cn').value.trim(),p=$('#cp').value;if(!n)return toast('It needs a name.');const{parent,...d}=D.chapters[ch];await put('chapters',ch,{...d,name:n,...(p?{parent:p}:{})});catEdit=null;render();toast('Saved.')},
  delch:async b=>{if(!sure(b,b.dataset.sure))return;const C=under(ch),up=D.chapters[ch].parent,Q=qsOf(ch);await trash([...C.map(i=>['chapters',i]),...Q.flatMap(i=>[['questions',i],['results',i]]),...Object.entries(D.exams).filter(([,e])=>C.includes(e.ch)).map(([i])=>['exams',i])],'Category');ch=up||null;render()},
  edit:b=>{const id=b.dataset.k;const d=structuredClone(id?D.questions[id]:{q:'',ch,m:'',pts:[{k:'',say:[],trap:[]}]});if(id)d.pts.forEach((p,i)=>p.was=i);fd=null;edit={id,d};render();scrollTo(0,0)},
  addp:()=>{readEd();edit.d.pts.push({k:'',say:[],trap:[]});render();$('#k'+(edit.d.pts.length-1)).focus()},rmp:b=>{readEd();edit.d.pts.splice(+b.dataset.i,1);render()},cancel:()=>{edit=fd=null;render()},
  saveq:async()=>{readEd();const d=edit.d;d.pts=d.pts.filter(p=>p.k);if(!d.q||!d.pts.length){if(!d.pts.length)d.pts=[{k:'',say:[],trap:[]}];render();return toast('It needs a question and at least one key point.')}const o=edit.id&&D.results[edit.id],old=edit.id&&D.questions[edit.id].pts.length,was=d.pts.map(p=>p.was);d.pts=d.pts.map(({was,...p})=>p);await put('questions',edit.id||uid(),{n:Date.now(),...d});
    if(o&&o.v.length===old&&(was.length!==old||was.some((w,i)=>w!==i))&&was.some(w=>w!=null))await put('results',edit.id,{...o,v:was.map(w=>o.v[w]??null)});edit=null;render();toast('Saved.')},
  delq:async b=>{const i=b.dataset.k;await trash([['questions',i],['results',i]],'Question');edit=null;render()},
  mk:()=>{const t=$('#paste').value;let r,w=[];try{const a=t.indexOf('{'),b=t.indexOf('['),obj=a>=0&&(b<0||a<b);r=JSON.parse(obj?t.slice(a,t.lastIndexOf('}')+1):t.slice(b,t.lastIndexOf(']')+1));if(obj){w=r.words;r=r.questions}}catch{return toast('That does not look complete. Paste Claude’s whole answer.')}
    const S=x=>String(x||''),L=x=>Array.isArray(x)?x.map(S).filter(Boolean):[];draft=(Array.isArray(r)?r:[]).filter(q=>q?.q&&Array.isArray(q.pts)).map(q=>({q:S(q.q),t:S(q.t),m:S(q.m),pts:q.pts.map(p=>({k:S(p?.k),ctx:L([p?.ctx].flat()),add:L([p?.add].flat()),say:L(p?.say),trap:L(p?.trap),...(L(p?.must).length?{must:L(p.must).filter(w=>Must.has(S(p.k),w)).slice(0,Must.MAX)}:{})})).filter(p=>p.k)})).filter(q=>q.pts.length);draft.words=(Array.isArray(w)?w:[]).filter(x=>x?.name).map(x=>({name:S(x.name).trim(),def:S(x.def),syn:L(x.syn),ex:S(x.ex),not:L(x.not)}));if(!draft.length&&!draft.words.length){draft=null;return toast('No questions were found in that text.')}render()},
  pgAdd:()=>addCat(pg),cpCourse:async()=>{if(await copy(courseAsk))toast('Copied. Paste it in Claude, then add your chapter.')},cpAns:async()=>{if(await copy(forClaude(res.rows[0])))toast('Copied. Paste it in Claude.')},
  keep:async()=>{const on=[...V.querySelectorAll('[data-d]')].filter(x=>x.checked).map(x=>+x.dataset.d),L=draft,nw=[...V.querySelectorAll('[data-w]')].filter(x=>x.checked).map(x=>draft.words[x.dataset.w]);busy='Saving';await addWords(nw,ch);let n=Date.now();const home=ch,subs={};for(const k of kids(home))subs[D.chapters[k].name.toLowerCase()]=k;for(const i of on){const{t,...q}=L[i];let c=home;if(t){c=subs[t.toLowerCase()];if(!c){c=subs[t.toLowerCase()]=uid();await put('chapters',c,{name:t,n:n++,parent:home})}}await put('questions',uid(),{ch:c,n:n++,...q})}draft=null;busy='';render();toast(on.length+' questions'+(nw.length?' and '+nw.length+' words':'')+' added.')},toss:()=>{draft=null;render()}
};
let lock=false;
document.addEventListener('click',e=>{const r=e.target.closest('.term.pickable');if(r&&!e.target.closest('a,summary,input'))r.querySelector('input').click()});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-a]');if(!b||lock||b.disabled)return;const f=A[b.dataset.a];if(!f)return;lock=!['grade','mk','fwd'].includes(b.dataset.a);try{await f(b)}catch(x){console.error(x);toast('Something went wrong. Nothing you wrote was lost.')}finally{lock=false}});
document.addEventListener('toggle',e=>{if(e.target.id==='trial')gl.open=e.target.open;if(e.target.dataset?.ck&&res){const[n,i]=e.target.dataset.ck.split('.'),p=res.rows[n]?.p[i];if(p)p.open=e.target.open}},true);
document.addEventListener('input',e=>{if(e.target.dataset.df){gl.doc.L[e.target.dataset.i][e.target.dataset.df]=e.target.value;return}if(e.target.dataset.xt!=null){xOf(e.target).t=e.target.value;return}if(lk&&e.target.id==='lq'){const s=siteOf(lk.site,lk.ctx)||{};if(s.at&&$('#lu')&&!s.list)$('#lu').value=e.target.value.trim()?s.at(e.target.value.trim()):''}if(e.target.id==='gt1'||e.target.id==='gt2')tryWords();if(e.target.id==='gs')sift();if(e.target.id==='ds'&&gl.doc){gl.doc.q=e.target.value;gl.doc.more=false;clearTimeout(siftDoc.t);siftDoc.t=setTimeout(siftDoc,120)}if(edit&&/^k\d+$/.test(e.target.id)){const i=e.target.id.slice(1),k=$('#k'+i).value;const p={...edit.d.pts[i],k};$(`[data-ideas="${i}"]`).innerHTML=ideaRow(p,+i);drawKnown(i,p)}if(e.target.id==='ans'&&view==='ask')LS.set('d-'+cur,e.target.value)});
document.addEventListener('change',async e=>{const t=e.target;if(t.dataset.rp)return tickPart(t);if(t.id==='rc'&&rd){rd.ctx=t.value;if(!rd.page)render();return}if(lk&&t.id==='lc'){keepLook();lk.ctx=t.value;lk.site=siteFor(t.value);lk.hits=null;lk.msg='';return drawLook()}if(lk&&t.dataset.lx){lk.src[t.dataset.lx].x=t.value;return}if(t.dataset.r)return setPart(t);if(t.id==='pvf'){const f=t.files[0];t.value='';if(f)pvFile(f);return}if(t.id==='pvp')return pvTo(parseInt(t.value)||pv.p);if(t.id==='dk'){gl.doc.keep=t.checked;return}if(t.id==='docf'){const f=t.files[0];t.value='';if(f)readDoc(f);return}if(t.id==='gc'){gl.c=t.value;return sift()}if(t.id==='gmove')return moveWords(t.value);if(t.dataset.sel){t.checked?gl.sel.add(t.dataset.sel):gl.sel.delete(t.dataset.sel);return selCount()}if(t.id==='dc'){gl.doc.ctx=t.value;gl.doc.L.forEach(x=>{if(!x.set)x.how=howFor(x)});return render()}if(t.dataset.dw!=null){gl.doc.L[t.dataset.dw].on=t.checked;return docCount()}if(t.dataset.dh!=null){const x=gl.doc.L[t.dataset.dh];x.how=t.value;x.set=true;return}if(t.id==='ownat'){keepText();lb.at=t.value;lb.own=null;lb.all=false;return relab()}if(t.id==='mq'){lb.q=t.value;lb.map=null;return}if(t.id==='restore'&&t.files[0]){try{await BPA.restore(await t.files[0].text());toast('Restored.')}catch(x){toast(typeof x==='string'?x:'That did not work.')}t.value=''}if(t.id==='date'&&ch){await put('chapters',ch,{...D.chapters[ch],exam:t.value});t.blur();render()}if(t.dataset.l){await put('later',t.dataset.l,{...D.later[t.dataset.l],done:t.checked});render()}});
BPA.onstatus=s=>{const e=$('#st');if(e)e.textContent=s;const n=$('#dot');if(n)n.textContent=s};
window.onInstallReady=()=>{if(how==='wait')showHow('ready')};addEventListener('appinstalled',()=>{window.installEvent=null;if(how)showHow(false);toast('Evaluate is installed. Look for it among your apps.')});
// arriving from the QR code: read it, wipe it from the address, then ask
try{localStorage.removeItem('evaluate:examiner')}catch{}
const arrive=()=>{const p=BPA.readPass(location.hash);if(!location.hash.startsWith('#link='))return;history.replaceState(null,'',location.pathname);if(p){offer=p;edit=null;view='sync'}else toast('That code could not be read. Scan it again.');render()};
addEventListener('hashchange',arrive);
render();arrive();connect();
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js',{scope:'./'}).catch(()=>{});
}
