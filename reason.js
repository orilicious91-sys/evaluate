// Reasoning without AI. Several definitions of the same thing are laid side by side; what most of them say is essential.
// An answer is compared with that, through the dictionaries and the web of facts (facts.txt), and it gets a mark with its reasons.
const Reason=(()=>{
const F={both:.7,one:.1,own:.3,key:.6,top:.2,pol:.3};
const flat=Words.flat;let cls=new Map,common=new Set,rules=[],sides=null,near=new Map,ok=false,job=null;
function parse(t){for(const raw of t.split('\n')){const s=raw.trim();if(!s||s[0]==='#')continue;
  if(s[0]==='~'){const i=s.indexOf(' '),n=s.slice(1,i);for(const w of s.slice(i+1).split(',').map(x=>flat(x.trim())))cls.has(w)?cls.get(w).add(n):cls.set(w,new Set([n]))}
  else if(s[0]==='-')s.slice(1).split(',').forEach(w=>common.add(w.trim()));
  else if(s[0]==='>')rules.push(s.slice(1).split('=').map(x=>x.trim().split(' ')));
  else if(s[0]==='<')sides=s.slice(1).split('|').map(x=>new Set(x.trim().split(' ')));
  else if(s[0]==='='){const[a,b]=s.slice(1).split(' ');near.set(a+' '+b,1);near.set(b+' '+a,1)}}ok=true}
const load=get=>job||=Words.glosses(get).catch(()=>{}).then(()=>get?get('facts.txt'):fetch('facts.txt').then(r=>{if(!r.ok)throw Error('facts');return r.text()})).then(parse).catch(e=>{job=null;throw e});
// the classes of a word, through its dictionary forms
const memo=new Map;
const classes=x=>{const id=x.f+(x.k?.fr?.size?'f':'');let r=memo.get(id);if(r)return r;r=new Set(cls.get(x.f)||[]);for(const w of[...(x.k?.en||[]),...(x.k?.fr||[])])for(const c of cls.get(w)||[])r.add(c);if(memo.size>5000)memo.clear();memo.set(id,r);return r};
const has=(x,c)=>classes(x).has(c);
// how close two words are: dictionary first, then the web of facts
function tie(a,b){const r=a.f===b.f?{r:'same',c:0}:a.x?Ideas.tie(a,b):Words.rel(a.k,b.k);if(r&&r.r!=='twin'&&r.c<=1.5)return r;const A=classes(a.x||a),B=classes(b);for(const c of A)if(B.has(c))return{r:'fact',c:1.2,k:c};for(const c of A)for(const d of B)if(near.has(c+' '+d))return{r:'near',c:1.8,k:c};if(r&&r.r!=='twin'&&r.c<=2.15)return r;const l=Words.linked((a.x||a).k,b.k,common);return l?{r:'link',c:2,l}:null}

/* ---- who gives and who asks ---- */
const PRON=/^(?:that|which|who|it|this|qui|il|elle|ce|cela|celui|ca)$/,THEY=/^(?:they|ils|elles|he|she)$/,DET=/^(?:an?|the|its|their|his|her|some|any|each|every|un|une|le|la|les|l|des|du|de|d|ses|son|sa|leurs?|this|these|for|to|a|of|by)$/;
const isNoun=x=>!x.stop&&Words.noun(x.k)&&!/^(?:more|less)$/.test(x.f);
function side(R,topic){const T=R.T;let sum=0,first=null;
  T.forEach((v,i)=>{const C=classes(v),give=[...sides[0]].some(c=>C.has(c)),take=[...sides[1]].some(c=>C.has(c));if(give===take||v.f==='used'&&/^(?:to|for|as|in)$/.test(T[i+1]?.f||''))return; // "used to" says nothing about who asks
   
    const p=T[i-1],n=T[i+1];if(p&&(DET.test(p.f)&&!/^(?:to|a)$/.test(p.f)||!p.stop&&[...sides[0]].some(c=>has(p,c))))return; // "the request", "answers requests"
    if(p?.f==='to'&&take&&!n)return;if(!Words.verb(v.k)&&!R.fr)return;
    if(/s$/.test(v.f)&&take&&p&&!PRON.test(p.f)&&!THEY.test(p.f)&&!isNoun(p)&&!topic.has(p.f))return;
    let who=null;if(n&&/^(?:by|par)$/.test(n.f)){const a=T.slice(i+2).find(isNoun);who=a&&!topic.has(a.f)?-1:1}
    else if(p&&/^(?:and|or|then|but|et|ou|puis|mais)$/.test(p.f)&&(first||T.slice(0,i-1).some(y=>!y.stop&&Words.verb(y.k))))who=first?first.who:1;
    else for(let j=i-1;j>=0&&who===null;j--){const x=T[j];if(topic.has(x.f))who=1;else if(THEY.test(x.f))who=T.slice(0,j).some(y=>has(y,'OTHER')&&!topic.has(y.f))?-1:1;else if(PRON.test(x.f)){const h=T.slice(0,j).reverse().find(y=>isNoun(y)||topic.has(y.f)),k=h?T.indexOf(h):-1,acted=T.slice(0,k).some(y=>!y.stop&&Words.verb(y.k)&&(!isNoun(y)||[...sides[0],...sides[1]].some(c=>has(y,c))));who=!h||topic.has(h.f)||!acted&&!has(h,'OTHER')?1:-1}
      else if(/^(?:one)$/.test(x.f))who=1;else if(isNoun(x)){const start=T.findIndex(y=>isNoun(y)||topic.has(y.f));who=has(x,'OTHER')||T.slice(0,j).some(y=>topic.has(y.f))||T.slice(0,j).some(y=>/^(?:the|le|la)$/.test(y.f))&&start===j&&T[j+1]===v?-1:1}}
    if(who===null)who=1;const neg=T.slice(Math.max(0,i-3),i).some(x=>x.neg)||T[i+1]?.neg,s=who*(give?1:-1)*(neg?-1:1);sum+=first?s*.6:s;first||={v,who,give,s,neg}});
  return first?{pol:Math.sign(sum)||first.s,first}:null}

/* ---- the frame "give a service / answer a request" ---- */
const VERBS=()=>new Set(rules.flat().map(r=>r[0]));
function acts(R){const T=R.all.filter(x=>!x.ghost),out=[];for(const[g,alts]of rules.entries())for(const[v,o]of alts){const a=[...T,...R.T.filter(x=>x.stop)].find(x=>has(x,v)&&(Words.verb(x.k)||R.fr)),b=a&&T.find(x=>x!==a&&!x.of?.includes(a)&&!a.of?.includes(x)&&has(x,o));if(a&&b){out.push({g,v:a,o:b,name:v+' '+o});break}}return out}

/* ---- what kind of thing it is ---- */
const DULL=/^(?:kind|type|sort|piece|part|form|thing|something|one|way|place|process|act|action|fact|when|name|term|result|case|set|group|state|general|system|sorte|type|genre|fait|chose|partie|forme|endroit|facon|processus)$/;
function genus(R,topic){const T=R.T;let i=0;const t=T.findIndex(x=>topic.has(x.f));if(t>=0&&t<5){const k=T.findIndex((x,j)=>j>t&&/^(?:is|are|means|refers|est|sont|designe)$/.test(x.f));if(k>0)i=k+1;else return null}else if(PRON.test(T[0]?.f||'')){if(!/^(?:is|are|est)$/.test(T[1]?.f||''))return null;i=2}else if(/^c$/.test(T[0]?.f||''))i=2;
  let g=null;for(let j=i;j<T.length&&j<i+9;j++){const x=T[j];if(/^(?:that|which|who|to|for|in|on|with|used|qui|que|pour|dans|when|quand|where|from|between|or|ou)$/.test(x.f)||x.f===','){if(g&&!DULL.test(g.f))break;if(/^(?:that|which|who|qui|que|to|when|quand|where)$/.test(x.f))break;continue}if(/^(?:of|de|d|du)$/.test(x.f)){if(g&&!DULL.test(g.f))break;continue}if(t<0&&g&&!R.fr&&Words.verb(x.k)&&/s$/.test(x.f)&&/^(?:an?|the|into|to|its|their|from|over|up|down|against)$/.test(T[j+1]?.f||''))return null;if(isNoun(x)&&!/ing$/.test(x.f))g=x;else if(g&&Words.verb(x.k)&&!Words.adj(x.f)&&!x.stop)break}
  const n=g&&T[T.indexOf(g)+1];if(t<0&&n&&!n.stop&&Words.verb(n.k)&&!/(?:ed|ing|en)$/.test(n.f)&&!R.fr)return null; // "prices fall" names no kind
  return g}

/* ---- "lava, ash and gases": a list ---- */
function lists(I){const T=I.R.T,t=I.R.text;let at=0;const pos=T.map(x=>{const i=t.indexOf(x.t,at);at=i<0?at:i+x.t.length;return[i<0?at:i,at]}),L=[];
  for(let i=0;i<I.length-1;i++){const a=I[i].x,b=I[i+1].x,ea=a.i+a.n-1,gap=T.slice(ea+1,b.i),raw=t.slice(pos[ea][1],pos[b.i][0]);if(gap.every(x=>/^(?:and|or|et|ou|an?|the|le|la|les|l|des|du|d|de)$/.test(x.f))&&/,|\b(?:and|or|et|ou)\b/.test(raw)&&Words.noun(a.k)&&Words.noun(b.k)){const g=L.find(g=>g.includes(I[i]));g?g.push(I[i+1]):L.push([I[i],I[i+1]])}}return L}
/* ---- several definitions side by side ---- */
// S: [{t, w, n, lead}] one sentence each, with where it comes from and its weight. What a leading one says counts most:
// the formal sources when there are some, or else the key point
function essence(S,topic){const C=[];let total=0;const formal=S.some(s=>s.lead),Top=S.filter(s=>s.lead&&s.n).sort((a,b)=>b.n-a.n)[0];const G=[],P=[];
  for(const[i,s]of S.entries()){if(!s.n)continue;const I=Ideas.ideas(s.t,s.p||{}),R=I.R;total+=s.n;const seen=new Set,Q=lists(I);G.push({g:genus(R,topic),s});const d=side(R,topic);if(d)P.push(d.pol*s.n*(formal&&!s.lead?F.pol:1));
    for(const x of I){if(x.off||topic.has(x.f)||x.x.of?.every(y=>topic.has(y.f)))continue;let c=C.find(c=>c.m.some(m=>{const h=y=>y.of?y.of[y.of.length-1]:y,L=[tie(m,x.x),tie(x,m.x),(m.x.of||x.x.of)&&Words.rel(h(m.x).k,h(x.x).k)];return L.some(r=>r&&r.r!=='twin'&&r.c<=1.3)}));if(!c)C.push(c={m:[],w:0,src:new Set,key:false});c.m.push(x);if(!seen.has(c)){seen.add(c);c.w+=s.n;c.src.add(s.w)}if(formal?s.lead:!i)c.key=true;if(s.lead){c.leads=(c.leads||0)+1;if(s===Top)c.top=true}else if(s.n)c.own=true;const q=Q.find(q=>q.includes(x));if(q){c.list=c.list||q.find(y=>y.cl)?.cl?.list||{m:[]};if(!c.list.m.includes(c))c.list.m.push(c);x.cl=c}}
    s.acts=acts(R)}
  for(const c of C){c.name=c.m[0].t;c.act=c.m.filter(m=>Words.verb(m.x.k)&&!Words.noun(m.x.k)||['GIVE','ANSWER','SEND','TURN','CONTROL','CHECK','ASK','USE','UP','DOWN','HIDE','LINK','KEEP','LET'].some(k=>has(m.x,k))).length*2>=c.m.length;c.share=c.w/total}
  // formal sources first: what several of them say is essential, then what one of them says and the key point too.
  // What only one source says counts a little; what only the key point says is not asked for
  const need=formal?C.filter(c=>c.key||c.share>=.45):C.filter(c=>c.key||c.share>=.45);
  for(const c of need)c.n=(formal?(c.leads>1||c.leads&&c.own?Math.max(c.share,F.both):c.key?c.share*(c.top?F.top:F.one):c.share*F.own):c.key?Math.max(c.share,S.length>2?.35:1):c.share)*(c.act?1.35:1);
  if(formal)for(const c of need)c.solo=!(c.leads>1||c.leads&&c.own);
  const said=need.some(c=>c.m.some(m=>[...sides[0],...sides[1]].some(k=>has(m.x,k)))),pol=said&&P.length?Math.sign(P.reduce((a,b)=>a+b,0)):0,Gn=G.map(x=>x.g).filter(Boolean);
  for(const c of need)c.kind=!c.act&&c.m.some(m=>Gn.some(g=>g.f===m.x.f||m.x.of?.some(y=>y.f===g.f)));
  return{need,all:C,genus:G,pol,acts:S.flatMap(s=>(s.acts||[]).map(a=>({...a,s}))),n:S.filter(s=>s.n).length,S,more:S.filter(s=>!s.n).map(s=>({...s,R:Ideas.read(Ideas.bare(s.t),Words.isFr(s.t))}))}}
function judge(E,text,topic){const A=Ideas.answer(text),Rs=[...A.levels[1].length?A.levels[1]:[],...A.levels[0]],whole=A.levels[2][0]||A.levels[1][0]||A.levels[0][0];if(!whole)return{v:0,score:0,got:[],miss:E.need.map(cl=>({cl})),why:[]};
  const why=[],W=whole.all.filter(x=>!x.ghost&&!topic.has(x.f)&&!x.of?.every(y=>topic.has(y.f))),stopV=whole.T.filter(x=>x.stop&&!x.neg&&classes(x).size),got=[],miss=[];
  const mine=[...new Map(Rs.concat(whole).flatMap(acts).map(a=>[a.g,a])).values()],frame=E.acts.find(a=>mine.some(m=>m.g===a.g)),fm=frame&&mine.find(m=>m.g===frame.g);
  const used=new Set;for(const c of E.need){let b=null;for(const x of[...W,...stopV])for(const m of c.m){const r=tie(m,x);if(r&&(!b||r.c<b.c))b={...r,x,m}}
    let cr=b?b.c<=1.3?1:b.c<=1.8?.85:.7:0,by=b;
    if(cr<.95&&c.m.some(m=>m.neg)){const y=W.find(x=>has(x,'BLOCK'));if(y){cr=1;by={r:'fact',c:1,x:y,m:c.m.find(m=>m.neg)}}}
    if(cr<.95&&frame&&fm&&c.m.some(m=>[...classes(m.x)].some(k=>rules[frame.g].flat().includes(k)))){cr=.95;by={r:'rule',x:fm.v,o:fm.o,m:c.m.find(m=>[...classes(m.x)].some(k=>rules[frame.g].flat().includes(k)))}}
    if(by&&!frame&&used.has(by.x)&&by.c>1)cr*=.5;if(by)used.add(by.x);(cr?got:miss).push({...(by||{}),cl:c,cr})}
  const g0=genus(A.levels[1][0]||A.levels[0][0],topic),light=c=>c.kind&&!g0?.f?c.n*.35:c.n;
  // of a list, one is nearly the whole
  for(const g of new Set(E.need.map(c=>c.list).filter(Boolean))){const inn=got.filter(x=>x.cl.list===g),out=miss.filter(x=>x.cl.list===g);if(inn.length&&out.length)for(const x of out){miss.splice(miss.indexOf(x),1);got.push({cl:x.cl,cr:.75*Math.max(...inn.map(y=>y.cr)),r:'list',via:inn[0]})}}
  let tot=0,sum=0;for(const g of got){tot+=light(g.cl);sum+=light(g.cl)*g.cr}for(const m of miss)tot+=light(m.cl);let score=tot?sum/tot:0,wrong=null;
  const g=genus(A.levels[1][0]&&A.levels[1][0].text.length>A.levels[0][0].text.length&&A.levels[0][0].text===A.levels[1][0].text.slice(0,A.levels[0][0].text.length)?A.levels[1][0]:A.levels[0][0],topic),Gs=E.genus.map(x=>x.g).filter(Boolean);let kind=null;
  if(g&&!DULL.test(g.f)&&Gs.length){const t=Gs.map(x=>x.f===g.f?{r:'same',c:0}:tie(x,g)||tie(g,x)).filter(Boolean).sort((a,b)=>a.c-b.c)[0];kind={g,t};const fam=Words.family(g.k);if(!t&&!E.need.some(c=>c.m.some(m=>tie(m,g)))&&fam.size&&!Gs.some(x=>[...Words.family(x.k)].some(k=>fam.has(k)))){score*=.45;why.push(['kind',g,Gs[0]])}}
  // "not organised", "a gas turns into a liquid": the words are there, the meaning is turned over
  const R0=[...A.levels[1],...A.levels[0]];
  // "nobody can read it without the key" and "only you can read it" say the same, so a "not" proves nothing there
  const twisted=E.S.some(s=>/(?:n['’]t|\b(?:not|nobody|never|only|without|no one|personne|seul|seulement|sans|ne)\b)/i.test(Ideas.bare(s.t)));
  if(!twisted)for(const x of got){const w=x.x;if(!w||w.ghost||x.r==='rule')continue;const R=R0.find(r=>r.all.includes(w)||r.T.includes(w))||whole,m=x.m;if(!Words.verb(w.k)&&!Words.adj(w.f)&&isNoun(w))continue;const mine=Ideas.negated(R,w);if(mine&&!m.neg&&!x.cl.m.some(y=>y.neg)){wrong='not';why.push(['not',w]);break}}
  // "does not let it pass" against "conducts it": the definition says no, the answer says yes
  const NO=/(?:n['\u2019]t|\b(?:not|nobody|never|only|without|no|none|cannot|ne|pas|sans|seule?s?|seulement|personne|aucune?)\b)/i;
  if(!wrong&&!NO.test(text)&&!whole.all.some(x=>has(x,'BLOCK')||has(x,'HIDE')||has(x,'PROTECT')||/^(?:un|il|in)(?=[a-z]{5})/.test(x.f)))for(const x of got){const m=x.cl.key&&x.cl.m.find(m=>m.neg);if(m&&x.x&&x.r!=='rule'&&x.r!=='list'&&!x.cl.m.some(y=>!y.neg)){wrong='not';why.push(['no',x.x,m]);break}}
  if(!wrong)for(const s of E.S){if(twisted||!(E.S.some(y=>y.lead)?s.lead:s.n>=2))continue;const r=Ideas.test(Ideas.ideas(s.t,s.p||{}),A,{topic});if((r.v==='swap'||r.v==='opposite')&&r.W.share>=.75){wrong=r.v;why.push(...r.why);break}}
  if(!wrong&&E.pol){const s=Rs.map(R=>side(R,topic)).filter(Boolean);if(s.length){const p=Math.sign(s.reduce((a,x)=>a+x.pol,0))||s[0].pol;if(p!==E.pol){wrong='roles';why.push(['roles',s[0].first])}}}
  // what every source says cannot be left out; and naming the right kind of thing is a start, not a definition
  const all=E.n>2&&miss.find(m=>m.cl.share>=.95&&m.cl.key&&!m.cl.kind);
  // "the hardware that manages the software", for a software that manages the hardware
  if(!wrong&&g0){const k=E.need.find(c=>c.kind),o=E.need.find(c=>c!==k&&!c.act&&c.m.some(m=>m.f===g0.f)),T0=whole.T.indexOf(g0);if(k&&o&&!/^(?:or|ou|and|et)$/.test(whole.T[T0+1]?.f||'')&&!k.m.some(m=>m.f===g0.f)&&whole.T.slice(T0+1).some(x=>k.m.some(m=>m.f===x.f))){wrong='swap';why.push(['swap'])}}
  // what it does, said with a verb no source uses: another thing is being described
  const tied=x=>got.some(y=>y.x===x||y.o===x||y.x?.of?.includes(x))||E.all.some(c=>c.m.some(m=>(tie(m,x)?.c??9)<=1.5)),other=whole.T.find(x=>!x.stop&&!topic.has(x.f)&&Words.verb(x.k)&&!(/ed$/.test(x.f)&&!/^(?:is|are|was|be|has|have)$/.test(whole.T[whole.T.indexOf(x)-1]?.f||''))&&(!isNoun(x)||/(?:s|e)$/.test(x.f)&&/^(?:that|which|who|to|it|qui|pour|il|elle)$/.test(whole.T[whole.T.indexOf(x)-1]?.f||''))&&!tied(x)&&![...sides[0],...sides[1]].some(k=>has(x,k))),odd=W.filter(x=>!x.of&&isNoun(x)&&!DULL.test(x.f)&&x!==g0&&!tied(x)).length;
  // the page says it: most of the answer is in one of its sentences about this word
  let page=null;const mineW=W.filter(x=>!x.of&&!DULL.test(x.f)&&!(kind?.g===x));if(mineW.length>=2)for(const s of E.more){const hit=mineW.filter(x=>s.R.all.some(y=>!y.ghost&&(y.f===x.f||(Ideas.tie(  {x:y,f:y.f,eq:[]},x)?.c??9)<=1.3)));const p=hit.length/mineW.length;if(hit.length>=2&&p>=.7&&(!page||p>page.p))page={p,s,hit}}
  if(page&&!wrong&&score>=.42)score=Math.max(score,.64);
  // the action itself is missing, or one end of a change ("a solid becomes a liquid"): at best half right
  const acts1=E.need.filter(c=>c.act&&c.key&&!c.solo).sort((a,b)=>b.n-a.n)[0],lost=acts1&&miss.some(m=>m.cl===acts1)&&other,half=acts1&&acts1.m.some(m=>has(m.x,'TURN'))&&miss.some(m=>m.cl.key&&!m.cl.act&&!m.cl.solo);
  // the right kind of thing and nothing more, when the sources say more
  const bare=E.need.some(c=>c.solo!==undefined)&&miss.length&&got.every(x=>x.cl.kind||x.cr<.6)&&!page;
  let v=wrong?0:score>=.62&&!all&&!lost&&!half&&!bare?1:score>=(other?.44:.36)||kind?.t&&kind.t.c<=1.8&&score>=.15&&!other&&!odd?.5:0;if(v===1&&kind&&!kind.t&&Gs.length&&!got.some(y=>y.cl.kind&&y.cr>=.85)){v=.5;why.push(['kind',kind.g,Gs[0]])}if(other&&!v)why.push(['other',other]);if(all&&v)why.push(['all',all]);
  // words of the answer that nothing in the definitions explains, and what kind of idea is missing: this is what a question is made of
  const lone=W.filter(x=>!x.of&&!x.stop&&!DULL.test(x.f)&&x!==g0&&x!==kind?.g&&x!==other&&!tied(x)&&!got.some(y=>y.x===x));
  return{v:E.need.length?v:1,score,got,miss,why,wrong,kind,A,page,other,lone,bare,g0,pol:E.pol,rule:fm&&frame&&fm.name!==frame.name?{mine:fm,theirs:frame}:null}}
/* ---- do two definitions speak of the same thing? ---- */
// the share of the ideas of one that the other has too. For the same word it is nearly always over .4, for two different things under .3
const APART=.3,memoA=new Map;
function agree(a,b,topic){const id=a+'\n'+b;if(memoA.has(id))return memoA.get(id);const half=(a,b)=>{const I=Ideas.ideas(a,{}).filter(x=>!topic.has(x.f)),B=Ideas.read(Ideas.bare(b),Words.isFr(b)).all.filter(x=>!x.ghost&&!topic.has(x.f));return I.length?I.filter(x=>B.some(y=>(tie(x,y)?.c??9)<=1.5)).length/I.length:0},r=Math.max(half(a,b),half(b,a));if(memoA.size>800)memoA.clear();memoA.set(id,r);return r}
/* ---- the mark of a whole answer ---- */
// src: other definitions of the word [{t, w, n, u}], read on the websites or written in the glossary. n 0 only supports
// lead: sources put above the key point. own: {n, lead}, when you gave your key point a place among them
function mark(q,text,src=[],own){const M=Ideas.mark(q,text),w=Ideas.topic(q.q),def=w&&q.pts.length===1;
  const topic=new Set(w?flat(w).split(/[^a-z0-9]+/).filter(x=>x.length>1&&!/^(?:of|the|an|de|la|le|en|et|and)$/.test(x)).flatMap(x=>[x,x+'s']).concat(flat(w)):[]);
  return q.pts.map((p,j)=>{const m=M[j],text_=m.W?.R?.text||'';
    if(m.trap)return{...m,v:0,sure:true,said:text_};if(m.v==='got'&&m.exact)return{...m,v:1,sure:true,said:text_};
    if(!def){const s=m.W?.share||0,v=m.v==='got'?1:m.v==='opposite'||m.v==='swap'?0:s>=.75?1:s>=.45?.5:0;return{...m,v,st:m.v,sure:m.v!=='ask',said:text_}}
    const o={off:p.off,eq:p.eq,on:p.on},all=src.map(s=>({...s,p:o})),lead=src.some(s=>s.lead&&s.n),
      // the first source decides what is spoken of. One that speaks of something else is set aside, and so is your key point then
      top=lead&&(own?.lead&&own.n>=Math.max(...src.map(s=>s.lead?s.n:0))?{t:p.k,w:'your key point'}:all.filter(s=>s.lead&&s.n).sort((a,b)=>b.n-a.n)[0]),off=lead?all.filter(s=>s.lead&&s.n&&s!==top&&agree(top.t,s.t,topic)<APART):[],rest=all.filter(s=>!off.some(y=>y===s||y.w===s.w&&y.u===s.u&&!(top.w===s.w&&top.u===s.u))),kOff=k=>lead&&top.t!==k&&agree(top.t,k,topic)<APART,L=[p.k,...(p.say||[])].slice(0,9).map((k,i)=>{const x=judge(essence([{t:k,w:i?p.from?.[k.toLowerCase().replace(/[\s.]+$/,'')]?.w||'an accepted definition':'your key point',n:lead?kOff(k)?0:own?.n||F.key:2,p:o,...(lead&&own?.lead?{lead:true}:{})},...rest],topic),text,topic);x.k=k;return x}).sort((a,b)=>b.v-a.v||b.score-a.score),x=L[0];
    let v=x.v;if(m.v==='got'&&!x.wrong&&!lead)v=1;const edge=Math.min(Math.abs(x.score-.62),Math.abs(x.score-.36));
    return{...m,v,st:m.v,x,...(lead?{first:top.w,apart:off.map(s=>s.w),kOff:kOff(p.k)}:{}),sure:(!!x.wrong||m.v==='got'||edge>.08)&&!(lead&&kOff(p.k)),said:text_||text}})}
/* ---- a good examiner asks before marking ---- */
// When the answer is neither right nor clearly wrong, the program says what it did not understand, or which kind of idea it misses.
// It never says the idea itself. p: the marks of the key points, extra: the sentences found in no key point. Gives {k, w} or null
function doubt(p,extra=[],asked=[]){const did=(k,w='')=>asked.some(a=>a.k===k&&flat(a.w||'')===flat(w)),q=(k,w)=>did(k,w)?null:{k,...(w?{w}:{})};if(!p.length||p.every(x=>x.v===1))return null;
  if(p.length>1||!p[0].x){if(p.some(x=>x.trap||x.st==='swap'||x.st==='opposite'))return null;const t=extra.map(x=>x.t).find(t=>!did('say',t));return t&&p.some(x=>x.v<1)?q('say',t):null}
  const x=p[0].x;if(x.wrong||p[0].trap||x.why.some(y=>y[0]==='kind'))return null;const act=x.miss.find(m=>m.cl.act&&!m.cl.solo)||x.miss.find(m=>m.cl.act),kind=!x.g0&&x.miss.some(m=>m.cl.kind);
  return(x.other&&q('word',x.other.t))||(act&&!x.got.some(g=>g.cl.act&&g.cr>=.6&&g.cl.n>=.3)&&q('does'))||x.lone.map(w=>q('word',w.t)).find(Boolean)||(kind&&q('kind'))||(x.bare&&x.got.length&&q('sort'))||(x.miss.length?q('more'):null)}
// the mark after a reply. a: the first answer, b: both together, o: the reply alone. A reply can say it all by itself.
// Together they are right only when one of them already had a good part of it: two wrong halves do not make a right answer
function joined(a,b,o){return b.map((y,j)=>{const x=a[j],z=o[j];if(!y.x)return y.trap||y.v>=x.v||/swap|opposite/.test(y.st)?y:x;if(y.x.wrong||z.x?.wrong)return{...y,v:Math.min(.5,y.v)};if(z.v===1)return z;
  const best=Math.max(x.best??x.x?.score??0,z.x?.score||0),adds=z.x&&!z.x.other&&!z.x.why.some(w=>w[0]==='kind')&&z.x.got.length&&y.x.score>(x.x?.score||0)+.01;
  if(y.v===1&&!(x.v===1||best>=.35&&adds))return{...y,best,v:.5};return y.v>=x.v?{...y,best}:{...x,best}})}
// does one of the pages say this too?
function backs(t,src,w){const topic=new Set(flat(w||'').split(/[^a-z0-9]+/)),W=Ideas.read(Ideas.bare(t),Words.isFr(t)).all.filter(x=>!x.ghost&&!x.of&&!x.stop&&!topic.has(x.f)&&!DULL.test(x.f));if(W.length<2)return null;let b=null;
  for(const s of src){const R=Ideas.read(Ideas.bare(s.t),Words.isFr(s.t)),hit=W.filter(x=>R.all.some(y=>!y.ghost&&(y.f===x.f||(Ideas.tie({x:y,f:y.f,eq:[]},x)?.c??9)<=1))),p=hit.length/W.length;if(hit.length>=2&&p>=.75&&(!b||p>b.p))b={p,...s}}return b}
return{F,load,mark,doubt,joined,backs,tie,classes,side,genus,acts,essence,judge,get up(){return ok},parse}})();
if(typeof module!=='undefined')module.exports=Reason;
