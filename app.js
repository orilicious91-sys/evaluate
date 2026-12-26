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
const D={chapters:{},questions:{},results:{},exams:{},later:{},run:{}};
let db=null,ready=false,late=false,view='home',ch=LS.get('ch'),cur=null,res=null,edit=null,draft=null,busy='';

/* ---------- saving and syncing ---------- */
const put=async(c,id,d)=>{D[c][id]=d;if(!db)return;try{await db.doc(c+'/'+id).set(d)}catch(e){toast(e.code==='quota_exceeded'?'Storage is full, so this was not saved.':'Not saved. Check your connection, then try again.')}};
const del=async(c,id)=>{delete D[c][id];if(db)try{await db.doc(c+'/'+id).delete()}catch{toast('Could not delete that. Try again.')}};
let tt;const toast=m=>{const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,3500)};
const typing=()=>['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName);
async function connect(){
  db=BPA.db;
  const got=new Set,names=Object.keys(D);const tm=setTimeout(()=>{late=true;if(!ready)render()},10000);
  for(const c of names)db.collection(c).onSnapshot(s=>{D[c]=Object.fromEntries(s.docs.map(d=>[d.id,d.data()]));
    if(!s.metadata.fromCache)got.add(c);if(got.size===names.length||s.docs.length&&c==='questions')ready=true;
    if(got.size===names.length){clearTimeout(tm);late=false}
    if(['home','later','build'].includes(view)&&!typing()&&!busy)render()},()=>{clearTimeout(tm);late=true;if(!ready)render()});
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
async function byMeaning(id,text){const q=D.questions[id];if(!text.trim())return q.pts.map(()=>({v:0,s:0,text:''}));
  const P=await vectors(id),U=units(text);for(const u of U)u.v=await emb(u.text);return score(U,P,Engine.cos)}

/* ---------- Claude as second examiner ---------- */
const second=()=>false;
const forClaude=r=>{const q=D.questions[r.id];return`You are a fair, exact examiner. Judge the meaning of my answer, not the wording. For each key point say: got it, nearly, or missing, and why in one short sentence. Then ask me one question that tests the same idea in a completely different domain.\n\nQuestion: ${q.q}\nKey points:\n${q.pts.map(p=>'- '+p.k).join('\n')}\nMy answer: ${r.text}`};
const courseAsk=`Below is part of my course. Find every idea I must understand and write open questions for them (4 to 12, no multiple choice), covering the whole text. Prefer "why" and "what happens if" over definitions, and make the last one apply the idea to a completely different domain. Write in the language of the text. For each: "q" the question, "t" a short topic name, "m" a correct full answer of 2 to 4 sentences, "pts" 1 to 4 key points; each has "k" (the idea, short), "say" (4 short everyday ways a student might say it, at least one in French and one in English), "trap" (1 to 2 short wrong statements students often make about it).
Reply with only a JSON array: [{"q":"","t":"","m":"","pts":[{"k":"","say":[""],"trap":[""]}]}]

My course:
`;
const copy=async t=>{try{await navigator.clipboard.writeText(t);return true}catch{toast('Copying was blocked by the browser.')}};
async function grade(items,step){ // both examiners; returns rows
  let rows=null,err=false;
  try{await loadEngine();rows=[];for(const[i,it]of items.entries()){step?.(`Comparing meanings, answer ${i+1} of ${items.length}.`);const s=await byMeaning(it.id,it.text);rows.push({...it,p:s.map(x=>({v:x.v,s:x.s,said:x.text,warn:x.warn||''}))})}}
  catch(e){console.error(e);err=true;rows=items.map(it=>({...it,p:D.questions[it.id].pts.map(()=>({v:0,s:null,said:'',warn:''}))}))}
  step?.('',rows);let note='';
  if(err)note='The meaning engine could not load here. Compare with the model answer and mark each point yourself.';
  return{rows,note,err}}
const saveRow=r=>{const o=D.results[r.id],p=mean(r.p.map(x=>x.v)),same=o&&o.at===r.at;return put('results',r.id,{ch:D.questions[r.id].ch,v:r.p.map(x=>x.v),text:r.text.slice(0,6000),at:r.at,hist:[...(o?.hist||[]).slice(same?0:-29,same?-1:undefined),{at:r.at,p}]})};

/* ---------- numbers ---------- */
const chs=()=>Object.entries(D.chapters).sort((a,b)=>(a[1].n||0)-(b[1].n||0));
const qsOf=c=>Object.entries(D.questions).filter(([,q])=>q.ch===c).sort((a,b)=>(a[1].n||0)-(b[1].n||0)).map(x=>x[0]);
const vOf=id=>{const r=D.results[id],q=D.questions[id];return r&&r.v.length===q.pts.length?r.v:null};
const known=c=>mean(qsOf(c).map(id=>mean(vOf(id)||[0])));
const exs=c=>Object.values(D.exams).filter(e=>e.ch===c).sort((a,b)=>a.at-b.at);
const weakest=(c,not)=>qsOf(c).filter(i=>i!==not).sort((a,b)=>{const f=i=>vOf(i)?1+mean(vOf(i)):0;return f(a)-f(b)||(D.results[a]?.at||0)-(D.results[b]?.at||0)})[0];
const dots=(v,n)=>`<span class="dots" role="img" aria-label="${v?v.filter(x=>x===1).length+' of '+n+' key points':'not tried yet, '+n+' key points'}">${Array.from({length:n},(_,i)=>`<i class="${v?CL[v[i]]:''}"></i>`).join('')}</span>`;

/* ---------- screens ---------- */
const SCENE=`<svg viewBox="0 0 1200 430" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs>
<linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d4676"/><stop offset=".55" stop-color="#5a86ab"/><stop offset="1" stop-color="#f6b5a4"/></linearGradient>
<linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d99a92"/><stop offset=".22" stop-color="#3f6d90"/><stop offset="1" stop-color="#17395c"/></linearGradient></defs>
<rect width="1200" height="320" fill="url(#a)"/><circle cx="930" cy="82" r="34" fill="#fff3e6"/><circle cx="918" cy="75" r="30" fill="#fffaf3"/>
<path d="M0 214q90-34 190-14 70-40 170-6 80-20 150 10 90 6 120 18H0zM1200 176q-90-26-170-4-60-26-130 2-70 0-100 18h400z" fill="#f9cdbd" opacity=".55"/>
<path d="M0 302q120-46 250-20 90-30 190 20v18H0z" fill="#6f91ad"/><rect y="318" width="1200" height="112" fill="url(#b)"/>
<path d="M560 326q40-54 120-70 60-46 150-44 100-8 160 40 90 14 130 74z" fill="#2a4d63"/><path d="M830 212q100-8 160 40 90 14 130 74H880q30-60-50-114z" fill="#1e3c52"/>
<g fill="#e7c9bd"><path d="M742 238V120h46v118zM806 240v-84h120v84zM944 246V94h54v152zM700 246v-54h34v54z"/></g>
<g fill="#a98a90"><path d="M770 238V120h18v118zM896 240v-84h30v84zM976 246V94h22v152zM722 246v-54h12v54z"/></g>
<g fill="#ff8a70"><path d="M734 122l31-62 31 62zM798 158l22-34h92l22 34zM934 96l37-76 37 76zM694 194l23-40 23 40z"/></g>
<g fill="#c9574a"><path d="M765 60l31 62h-22zM912 124l22 34h-34zM971 20l37 76h-26zM717 154l23 40h-15z"/></g>
<path d="M765 60V42l16 6-16 6M971 20V0l18 7-18 7" fill="#fff3e6" stroke="#fff3e6" stroke-width="2"/>
<g fill="#fff0b8"><path d="M757 176v-18a8 8 0 0116 0v18zM963 148v-20a8 8 0 0116 0v20zM963 196v-20a8 8 0 0116 0v20zM820 200v-18a8 8 0 0116 0v18zM850 240v-32a13 13 0 0126 0v32zM888 200v-18a8 8 0 0116 0v18zM711 222v-12a6 6 0 0112 0v12z"/></g>
<path d="M863 240q-6 44-40 52t-30 34h34q0-20 30-30t24-56z" fill="#e7c9bd"/>
<g fill="#2f6a62"><path d="M640 284q-8-40 14-60 22 20 14 60zM1036 276q-8-44 16-66 24 22 16 66z"/></g><g fill="#1f4c4d"><path d="M654 224q22 20 14 60h-10q6-34-4-60zM1052 210q24 22 16 66h-12q8-38-4-66z"/></g>
<path d="M760 338h70M790 352h150M850 368h60M930 340h50M880 386h90" stroke="#ffd9a8" stroke-width="4" stroke-linecap="round" opacity=".75"/>
<g class="boat"><path d="M392 366h112q-10 26-30 26h-54q-20 0-28-26z" fill="#7a3a35"/><path d="M448 366h56q-10 26-30 26h-26z" fill="#5a2827"/><path d="M446 360V286q44 28 50 74z" fill="#fff3e6"/><path d="M438 360v-58q-28 24-34 58z" fill="#f6b5a4"/></g></svg>`;
const NAV=[['home','Exam hall'],['build','Questions'],['later','Later list'],['sync','Sync']];
function render(){
  if(!D.chapters[ch])ch=chs()[0]?.[0]||null;
  $('#nav').innerHTML=NAV.map(([k,n])=>`<button data-a="go" data-k="${k}" aria-current="${view===k||(k==='home'&&['ask','exam','done'].includes(view))}">${n}${k==='later'&&Object.values(D.later).some(x=>!x.done)?` (${Object.values(D.later).filter(x=>!x.done).length})`:''}</button>`).join('');
  V.innerHTML=({home,ask,exam,done,build,later,sync})[view]();
  const a=$('#ans');if(a&&view==='ask')a.value=LS.get('d-'+cur)||'';if(a&&view==='exam')a.value=D.run.current?.a[D.run.current.i]||'';
}
const pick=()=>`<div class="chips" role="group" aria-label="Chapter">${chs().map(([id,c])=>`<button data-a="ch" data-k="${id}" aria-pressed="${id===ch}">${esc(c.name)}</button>`).join('')}</div>`;
function home(){
  const hero=`<header class="scene">${SCENE}<div class="txt band"><div class="in"><h1>Evaluate</h1><p>No choices to pick from. Write what you know, and see what is missing.</p></div></div></header>`;
  if(!ch)return hero+`<div class="band"><div class="in head"><p>${ready?'No chapters yet. Open Questions to make your first one.':late?'Your chapters cannot be reached yet. Reload the page.':'Opening your chapters…'}</p></div></div>`;
  const c=D.chapters[ch],Q=qsOf(ch),E=exs(ch),best=Math.max(0,...E.map(e=>e.pct)),run=D.run.current;
  const left=c.exam?Math.round((new Date(c.exam+'T00:00')-today())/864e5):null;
  const g={};Q.forEach(i=>(g[D.questions[i].t||'Questions']??=[]).push(i));
  return hero+`<div class="band"><div class="in head">${late?'<p>This may be out of date: your saved work cannot be reached right now.</p>':''}${pick()}
<div class="figs"><div><b>${pc(known(ch))}%</b><span>of this chapter’s key points held</span></div><div><b>${E.length?best+'%':'None yet'}</b><span>${E.length?'your best exam: the one to beat':'no exam to beat'}</span></div>
<div><b>${left==null?'No date':left<0?'Passed':left===0?'Today':left+(left===1?' day':' days')}</b><label for="date"><span>exam day</span></label><input type="date" id="date" value="${esc(c.exam||'')}" style="max-width:180px"></div></div>
<div class="row">${run&&run.q.every(i=>D.questions[i])?`<button class="go" data-a="resume">Continue your exam (${run.i+1} of ${run.q.length})</button><button class="line" data-a="drop">Drop it</button>`:Q.length?`<button class="go" data-a="next">Practise one question</button><button class="line" data-a="start" data-k="5">Quick exam, ${Math.min(5,Q.length)} questions</button>${Q.length>5?`<button class="line" data-a="start" data-k="99">Full exam, all ${Q.length}</button>`:''}`:'<p>This chapter has no questions yet. Add some under Questions.</p>'}</div></div></div>
<div class="band"><div class="in stack">${Q.length?`<section class="sheet"><h2>What you hold so far</h2><p class="hint">Each circle is one key point: full when you said it, half when you nearly did, red when it was missing.</p><div class="qs">${Object.entries(g).map(([t,L])=>`<h3>${esc(t)}</h3><ul class="qs" style="margin:0">${L.map(i=>`<li><button data-a="ask" data-k="${i}"><span>${esc(D.questions[i].q)}</span>${dots(vOf(i),D.questions[i].pts.length)}</button></li>`).join('')}</ul>`).join('')}</div></section>`:''}
${E.length?`<section class="sheet"><h2>You against your past self</h2><div class="hist">${E.slice(-12).map(e=>`<div class="${e.pct===best?'best':''}"><span>${day(e.at)}, ${e.rows.length} q.</span><u><i style="width:${e.pct}%"></i></u><b>${e.pct}%</b></div>`).join('')}</div></section>`:''}</div></div>`}
const park=()=>`<details><summary>A question is pulling you away? Park it</summary><p class="hint">Write it down, keep going, and climb that wall another day.</p><div class="row" style="margin-top:8px"><input id="park" aria-label="Question to park" placeholder="What does… really mean?" style="flex:1 1 220px;width:auto"><button class="soft" data-a="park">Park it</button></div></details>`;
const opt=()=>`<p class="status" id="eng" role="status">${esc(engMsg)}</p>`;
const shell=h=>`<div class="band"><div class="in stack" style="padding-top:24px"><section class="sheet">${h}</section></div></div>`;
function ask(){const q=D.questions[cur];if(!q){view='home';return home()}
  return shell(`<p class="hint">${esc(D.chapters[q.ch]?.name)} · ${q.pts.length} key points to find</p><h2 class="ask">${esc(q.q)}</h2>
<textarea id="ans" class="page" rows="8" aria-label="Your answer" placeholder="Your own words, English or French, spelling doesn’t matter." ${res?'readonly':''}></textarea>
${res?result(res.rows[0],0)+`<div class="row"><button class="go" data-a="next">Next question</button><button class="soft" data-a="again">Try this one again</button>${res.rows[0].text.trim()?'<button class="soft" data-a="cpAns">Copy for Claude to double-check</button>':''}</div>`:
`<div class="row" style="margin-top:14px"><button class="go" data-a="grade">Grade my answer</button><button class="soft" data-a="giveup">I don’t know, show me</button></div>${opt()}`}${park()}`)}
function result(r,n){const q=D.questions[r.id],got=r.p.filter(x=>x.v===1).length;
  return`<p class="big" style="margin-top:18px">${got} of ${q.pts.length}</p><p class="hint">key points said${res.wait?'. '+esc(res.wait):res.note?'. '+esc(res.note):''}</p>
<ul class="pts">${r.p.map((p,i)=>`<li class="${CL[p.v]}"><span class="st">${LBL[p.v]}</span> · ${esc(q.pts[i].k)}${p.said&&p.s>=.35?`<q>${esc(p.said)}</q>`:''}${p.why?`<p style="margin-top:4px">${esc(p.why)}</p>`:''}
${p.s>=.2&&!p.warn&&r.text.trim()?`<div class="near"><span>Closeness in meaning</span><u><i style="width:${pc(Math.max(0,p.s))}%"></i></u><span>${Math.max(0,p.s).toFixed(2)}</span></div>`:''}
${p.warn&&p.v<1?`<p class="warn">Careful: “${esc(p.warn)}” sounds like a common mistake.</p>`:''}${p.v<1&&!res.wait&&r.text.trim()?`<button data-a="did" data-n="${n}" data-i="${i}">I did say this. Count it and learn my wording</button>`:''}</li>`).join('')}</ul>
${r.mistake?`<p class="warn"><b>To correct:</b> ${esc(r.mistake)}</p>`:''}<details ${got<q.pts.length&&!res.wait?'open':''}><summary>A full answer</summary><p>${esc(q.m)}</p></details>${r.next?`<details><summary>The same idea in another world</summary><p>${esc(r.next)}</p></details>`:''}`}
function exam(){const r=D.run.current;if(!r){view='home';return home()}const q=D.questions[r.q[r.i]];
  if(busy)return shell(`<h2>Marking your exam</h2><p class="status" id="step" role="status">${esc(busy)}</p>${opt()}`);
  return shell(`<p class="hint">Question ${r.i+1} of ${r.q.length}. Marks come at the end.</p><div class="bar"><i style="width:${r.i/r.q.length*100}%"></i></div><h2 class="ask">${esc(q.q)}</h2>
<textarea id="ans" class="page" rows="8" aria-label="Your answer" placeholder="Your own words, English or French."></textarea>
<div class="row" style="margin-top:14px"><button class="go" data-a="fwd">${r.i+1<r.q.length?'Next question':'Hand in my exam'}</button>${r.i?'<button class="soft" data-a="back">Back</button>':''}<button class="soft" data-a="pause">Pause</button></div>${opt()}${park()}`)}
function done(){const{rows,pct,prev}=res;return shell(`<p class="hint">Exam result${res.note?'. '+esc(res.note):''}</p><p class="big">${pct}%</p><p style="margin:8px 0 4px;font-size:18px">${prev==null?'Your first mark. Next time, this is the one to beat.':pct>prev?`You beat your past self by ${pct-prev} points.`:pct===prev?'Level with your best. One more key point would do it.':`Your best is still ${prev}%. You were ${prev-pct} points away.`}</p>
${rows.map((r,n)=>`<details><summary><span style="flex:1">${esc(D.questions[r.id].q)}</span>${dots(r.p.map(x=>x.v),r.p.length)}</summary><p class="hint">You wrote</p><p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(r.text||'Nothing')}</p>${result(r,n)}</details>`).join('')}<div class="row" style="margin-top:16px"><button class="go" data-a="go" data-k="home">Back to the exam hall</button></div>`)}
function build(){
  if(edit)return editor();const Q=ch?qsOf(ch):[];
  return`<div class="band"><div class="in head"><h1 style="font-size:clamp(30px,5vw,42px)">Your questions</h1>${pick()}<div class="row"><input id="newch" placeholder="New chapter, for example Thermodynamics 1" aria-label="New chapter name" style="flex:1 1 240px;width:auto;max-width:420px"><button class="line" data-a="addch">Add chapter</button></div></div></div>
<div class="band"><div class="in stack">${ch?`<section class="sheet"><h2>${esc(D.chapters[ch].name)}</h2><ul class="qs">${Q.map(i=>`<li><button data-a="edit" data-k="${i}"><span>${esc(D.questions[i].q)}</span><span class="hint">${D.questions[i].pts.length} points</span></button></li>`).join('')||'<li class="hint" style="padding:12px 0">No questions yet.</li>'}</ul>
<div class="row" style="margin-top:14px"><button class="go" data-a="edit" data-k="">Write a question</button><button class="soft" data-a="delch">Delete chapter</button></div></section>
<section class="sheet"><h2>Make questions from your course</h2><p class="hint" style="margin-top:6px">Copy the instructions, paste them in Claude followed by your chapter, then bring the answer back here. Claude finds the key points the chapter expects you to know, so nothing is forgotten.</p>
${draft?`<div class="form">${draft.map((q,i)=>`<label class="row" style="flex-wrap:nowrap;align-items:flex-start;font-weight:400"><input type="checkbox" data-d="${i}" checked style="flex:none;width:22px;height:22px;margin-top:2px"><span><b>${esc(q.q)}</b><br><small>${q.pts.map(p=>esc(p.k)).join(' · ')}</small></span></label>`).join('')}<div class="row"><button class="go" data-a="keep">Add the ticked ones</button><button class="soft" data-a="toss">Throw them away</button></div></div>`
:`<div class="form"><div><button class="soft" data-a="cpCourse">Copy the instructions</button></div><textarea id="paste" rows="6" aria-label="Claude’s answer" placeholder="Paste Claude’s answer here"></textarea><div><button class="go" data-a="mk">Read the questions</button></div></div>`}</section>`:''}</div></div>`}
function editor(){const q=edit.d;return shell(`<h2>${edit.id?'Edit question':'New question'}</h2><div class="form">
<label for="eq">Question<textarea id="eq" rows="2">${esc(q.q)}</textarea></label><label for="et">Topic <small>groups questions on the first page</small><input id="et" value="${esc(q.t)}"></label><label for="em">A full answer <small>shown after you try</small><textarea id="em" rows="4">${esc(q.m)}</textarea></label>
<h3 style="font-size:22px">Key points</h3>${q.pts.map((p,i)=>`<div class="pt"><label for="k${i}">Point ${i+1}<input id="k${i}" data-p="k" value="${esc(p.k)}"></label><label for="s${i}">Other ways to say it <small>one per line; more ways means better marking</small><textarea id="s${i}" rows="3">${esc((p.say||[]).join('\n'))}</textarea></label><label for="r${i}">Common mistakes <small>one per line; these never count</small><textarea id="r${i}" rows="2">${esc((p.trap||[]).join('\n'))}</textarea></label>${q.pts.length>1?`<button class="soft" data-a="rmp" data-i="${i}">Remove point ${i+1}</button>`:''}</div>`).join('')}
<div class="row"><button class="soft" data-a="addp">Add a key point</button></div><div class="row"><button class="go" data-a="saveq">Save question</button><button class="soft" data-a="cancel">Cancel</button>${edit.id?'<button class="soft" data-a="delq">Delete</button>':''}</div></div>`)}
const readEd=()=>{const L=s=>$(s).value.split('\n').map(x=>x.trim()).filter(Boolean);edit.d={...edit.d,q:$('#eq').value.trim(),t:$('#et').value.trim(),m:$('#em').value.trim(),pts:edit.d.pts.map((_,i)=>({k:$('#k'+i).value.trim(),say:L('#s'+i),trap:L('#r'+i)}))}};
function later(){const L=Object.entries(D.later).sort((a,b)=>!!a[1].done-!!b[1].done||b[1].at-a[1].at);
  return shell(`<h2>Parked for later</h2><p class="hint" style="margin-top:6px">The walls you chose not to climb mid-lesson. Take one when you feel like it.</p><div class="row" style="margin-top:14px"><input id="park" aria-label="Question to park" placeholder="What does quantified really mean?" style="flex:1 1 220px;width:auto"><button class="go" data-a="park">Park it</button></div>
<ul class="qs">${L.map(([id,x])=>`<li class="row" style="padding:8px 0;flex-wrap:nowrap"><input type="checkbox" data-l="${id}" ${x.done?'checked':''} style="flex:none;width:22px;height:22px" aria-label="Answered"><span style="flex:1;${x.done?'text-decoration:line-through;color:var(--mut)':''}">${esc(x.text)}${x.from?`<br><small class="hint">while on: ${esc(x.from)}</small>`:''}</span><button class="soft" data-a="dell" data-k="${id}" style="display:block;width:auto;padding:9px 14px">Delete</button></li>`).join('')||'<li class="hint" style="padding:14px 0">Nothing parked.</li>'}</ul>`)}

const short=()=>`<span id="st">${esc(BPA.state)}</span>`;
function sync(){return shell(`<h2>Phone and laptop</h2><p style="margin-top:8px"><b>${short()}</b>${BPA.repo?` with ${esc(BPA.repo)}`:''}</p>
${BPA.repo?`<p class="hint" style="margin-top:6px">What you do here reaches your other devices in about 20 seconds while they are open.</p><div class="row" style="margin-top:14px"><button class="go" data-a="syncNow">Sync now</button><button class="soft" data-a="unlink">Stop syncing this device</button></div>`
:`<ol style="padding-left:20px;margin:14px 0;display:grid;gap:10px"><li><a href="https://github.com/new?name=evaluate-data&visibility=private" target="_blank" rel="noopener">Create a private repository</a> named evaluate-data. Leave it empty. Once is enough for all your devices.</li><li><a href="https://github.com/settings/personal-access-tokens/new?name=Evaluate&contents=write&expires_in=366" target="_blank" rel="noopener">Make a key for it</a>. Under Repository access, choose <b>Only select repositories</b> and pick only evaluate-data. Under Permissions, Contents must be Read and write.</li><li>Fill in both boxes below, on each device.</li></ol>
<div class="form"><label for="repo">Private repository<input id="repo" placeholder="yourname/evaluate-data" autocapitalize="off" autocomplete="off" spellcheck="false"></label><label for="key">Key <small>stays on this device</small><input id="key" type="password" autocomplete="off"></label><div><button class="go" data-a="link">Connect</button></div><p class="status" id="linkmsg" role="status"></p></div>`}
<details><summary>Backup file</summary><div class="row"><button class="soft" data-a="save">Save a backup</button><label class="row" style="font-weight:400">Restore one <input type="file" id="restore" accept=".json,application/json" style="width:auto"></label></div></details>
<p class="hint" style="margin-top:14px">This app keeps its own storage and its own repository. It refuses files and repositories that belong to another app.</p>`)}

/* ---------- actions ---------- */
const go=v=>{view=v;res=null;render();scrollTo(0,0)};
const openQ=id=>{if(!id)return;cur=id;go('ask');loadEngine().catch(()=>{})};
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
const A={
  link:async()=>{const m=$('#linkmsg');m.textContent='Checking the repository.';try{await BPA.connect($('#repo').value,$('#key').value);render();toast('Connected.')}catch(e){m.textContent=typeof e==='string'?e:'That did not work. Try again.'}},
  unlink:b=>{if(sure(b,'Tap again to stop')){BPA.disconnect();render()}},syncNow:()=>BPA.sync(),
  save:()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([BPA.backup()],{type:'application/json'}));a.download='evaluate-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9000)},
  go:b=>{edit=null;go(b.dataset.k)},ch:b=>{ch=b.dataset.k;LS.set('ch',ch);draft=null;render()},
  ask:b=>openQ(b.dataset.k),next:()=>openQ(weakest(ch,view==='ask'?cur:null)||cur),again:()=>{res=null;LS.set('d-'+cur,null);render();$('#ans').focus()},
  grade:()=>{const t=$('#ans').value;t.trim()?gradeOne(t):toast('Write something first, even one line.')},giveup:()=>{const r={id:cur,text:$('#ans').value,at:Date.now(),p:D.questions[cur].pts.map(()=>({v:0,s:null}))};res={rows:[r],note:'Read the full answer, then try again in your own words'};saveRow(r);render()},
  did:async b=>{const r=res.rows[b.dataset.n],i=+b.dataset.i,q=D.questions[r.id],t=(r.p[i].said&&r.p[i].s>=.35?r.p[i].said:r.text).slice(0,300);r.p[i].v=1;r.p[i].why='';
    const pts=q.pts.map((p,j)=>j===i?{...p,say:[...(p.say||[]),t]}:p);await put('questions',r.id,{...q,pts});await saveRow(r);if(view==='done'){res.pct=pc(mean(res.rows.map(x=>mean(x.p.map(p=>p.v)))));await put('exams',res.id,exDoc())}render();toast('Counted. It will recognise that wording next time.')},
  start:async b=>{const Q=qsOf(ch),n=+b.dataset.k,q=Q.map(i=>[Math.random(),i]).sort((x,y)=>x[0]-y[0]).slice(0,n).map(x=>x[1]);await put('run','current',{ch,kind:n>5?'full':'quick',q,a:q.map(()=>''),i:0,at:Date.now()});go('exam');loadEngine().catch(()=>{})},
  resume:()=>{go('exam');loadEngine().catch(()=>{})},drop:async b=>{if(sure(b,'Tap again to drop')){await del('run','current');render()}},
  fwd:async()=>{const r=D.run.current,last=r.i+1>=r.q.length;await keepRun(last?0:1);last?handIn():go('exam')},back:async()=>{await keepRun(-1);go('exam')},pause:async()=>{await keepRun(0);go('home')},
  park:async()=>{const t=$('#park').value.trim();if(!t)return;$('#park').value='';await put('later',uid(),{text:t,at:Date.now(),done:false,from:view==='ask'?D.questions[cur].q:''});if(view==='later')render();toast('Parked. Keep going.')},
  dell:async b=>{await del('later',b.dataset.k);render()},
  addch:async()=>{const n=$('#newch').value.trim();if(!n)return;const id=uid();await put('chapters',id,{name:n,n:Date.now()});ch=id;LS.set('ch',id);render()},
  delch:async b=>{if(!sure(b,'Tap again: deletes its questions too'))return;for(const i of qsOf(ch)){await del('questions',i);await del('results',i)}await del('chapters',ch);ch=null;render()},
  edit:b=>{const id=b.dataset.k;edit={id,d:structuredClone(id?D.questions[id]:{q:'',t:'',m:'',pts:[{k:'',say:[],trap:[]}]})};render();scrollTo(0,0)},
  addp:()=>{readEd();edit.d.pts.push({k:'',say:[],trap:[]});render();$('#k'+(edit.d.pts.length-1)).focus()},rmp:b=>{readEd();edit.d.pts.splice(+b.dataset.i,1);render()},cancel:()=>{edit=null;render()},
  saveq:async()=>{readEd();const d=edit.d;d.pts=d.pts.filter(p=>p.k);if(!d.q||!d.pts.length){if(!d.pts.length)d.pts=[{k:'',say:[],trap:[]}];render();return toast('It needs a question and at least one key point.')}await put('questions',edit.id||uid(),{ch,n:Date.now(),...d});edit=null;render();toast('Saved.')},
  delq:async b=>{if(!sure(b,'Tap again to delete'))return;await del('questions',edit.id);await del('results',edit.id);edit=null;render()},
  mk:()=>{const t=$('#paste').value;let r;try{r=JSON.parse(t.slice(t.indexOf('['),t.lastIndexOf(']')+1))}catch{return toast('That does not look complete. Paste Claude’s whole answer.')}
    const S=x=>String(x||''),L=x=>Array.isArray(x)?x.map(S).filter(Boolean):[];draft=(Array.isArray(r)?r:[]).filter(q=>q?.q&&Array.isArray(q.pts)).map(q=>({q:S(q.q),t:S(q.t),m:S(q.m),pts:q.pts.map(p=>({k:S(p?.k),say:L(p?.say),trap:L(p?.trap)})).filter(p=>p.k)})).filter(q=>q.pts.length);if(!draft.length){draft=null;return toast('No questions were found in that text.')}render()},
  cpCourse:async()=>{if(await copy(courseAsk))toast('Copied. Paste it in Claude, then add your chapter.')},cpAns:async()=>{if(await copy(forClaude(res.rows[0])))toast('Copied. Paste it in Claude.')},
  keep:async()=>{const on=[...V.querySelectorAll('[data-d]')].filter(x=>x.checked).map(x=>+x.dataset.d),L=draft;busy='Saving';let n=Date.now();for(const i of on)await put('questions',uid(),{ch,n:n++,...L[i]});draft=null;busy='';render();toast(on.length+' questions added.')},toss:()=>{draft=null;render()}
};
let lock=false;
document.addEventListener('click',async e=>{const b=e.target.closest('[data-a]');if(!b||lock||b.disabled)return;const f=A[b.dataset.a];if(!f)return;lock=!['grade','mk','fwd'].includes(b.dataset.a);try{await f(b)}catch(x){console.error(x);toast('Something went wrong. Nothing you wrote was lost.')}finally{lock=false}});
document.addEventListener('input',e=>{if(e.target.id==='ans'&&view==='ask')LS.set('d-'+cur,e.target.value)});
document.addEventListener('change',async e=>{const t=e.target;if(t.id==='restore'&&t.files[0]){try{await BPA.restore(await t.files[0].text());toast('Restored.')}catch(x){toast(typeof x==='string'?x:'That did not work.')}t.value=''}if(t.id==='date'&&ch){await put('chapters',ch,{...D.chapters[ch],exam:t.value});t.blur();render()}if(t.dataset.l){await put('later',t.dataset.l,{...D.later[t.dataset.l],done:t.checked});render()}});
BPA.onstatus=s=>{const e=$('#st');if(e)e.textContent=s;const n=$('#dot');if(n)n.textContent=s};
render();connect();
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js',{scope:'./'}).catch(()=>{});
}
