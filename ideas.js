// The examiner without AI. A key point is cut into ideas; each idea must be found in the answer, as the same word,
// a word the dictionaries tie to it, one of your glossary, or one you accepted before. Every decision can be explained.
const Ideas=(()=>{
const set=s=>new Set(s.split(' ')),flat=Words.flat;
const STOP=set(`a an the this that these those it its he she they them their his her you your we our i me my is are was were be been being am do does did has have had having will would can could may might must shall should of to in on at by for with from into onto over under between about as than then so and or but happen happens occur occurs place takes if when while where which who whom whose what how why because there here also too very just only even still such both either neither own out off again further once more most some any all each every another other others one ones thing things something way ways kind kinds sort sorts type types part parts called call calls named known used use uses using using get gets got make makes made let lets see means mean etc eg ie s t d ll re ve m don doesn didn isn aren wasn weren won able like lot lots much many few well now always often usually sometimes generally mostly mainly really quite rather actually basically simply
 le la les l un une des du de d au aux ce cet cette ces il elle ils elles on se s son sa ses leur leurs notre votre mon ma mes ton ta tes nous vous je tu me te lui y en est sont etait etaient etre ete sera serait soit a ont avait avoir ai as fait faire font peut peuvent pouvoir doit doivent qui que quoi dont ou où et mais donc or car si quand lorsque comme pour par avec sans sur sous dans entre chez plus tres aussi alors ainsi meme memes tout toute tous toutes chaque autre autres chose choses sorte sortes type partie appele appelee appelle appelles c n j m qu t ne cela ca celui celle ceux celles permet permettent souvent toujours generalement through against according around across during along among within upon toward beside behind onto based thanks due selon contre travers pendant durant parmi lors grace afin depuis jusqu jusque`.replace(/\n/g,' '));
for(const w of['more','less','moins','fewer','without','sans'])STOP.delete(w);
const LIGHT=set('point given certain different various particular single set number amount place time able well good order case example exemple cas fois maniere facon given donne certain certains plusieurs different person people personne personnes gens');
const NEG=/^(?:not|never|no|none|nothing|cannot|without|nor|n't|cant|dont|doesnt|didnt|isnt|arent|wont|wasnt|pas|jamais|aucun|aucune|sans|ni|rien)$/;
const NUM=Object.fromEntries('zero 0,one 1,two 2,three 3,four 4,five 5,six 6,seven 7,eight 8,nine 9,ten 10,un 1,deux 2,trois 3,quatre 4,cinq 5,sept 7,huit 8,neuf 9,dix 10,double 2,twice 2'.split(',').map(x=>x.split(' ')));
const PRON=/^(?:it|this|that|they|these|those|he|she|which|il|elle|ils|elles|ce|c|cela|ça|ca|celui|on)$/;
// brackets and examples illustrate a key point; they are not asked for
const bare=k=>k.replace(/\([^)]*\)/g,' ').replace(/[,;]?\s*\b(?:such as|for example|for instance|e\.g\.?|par exemple|comme par exemple|tel(?:le)?s? que)\b[^,;.]*/gi,' ').replace(/\s+/g,' ').trim();
const split=t=>(t.normalize('NFC').replace(/n[’']t\b/g,' n\'t').replace(/cannot/gi,'can not').replace(/[’`]/g,"'").match(/n't|[\p{L}]+\d+[\p{L}\d]*|\d+(?:[.,]\d+)*|[\p{L}]+(?:-[\p{L}]+)*|[\p{L}]/giu)||[]);
const sents=t=>t.split(/(?<=[.!?;])\s+|\n+/).map(s=>s.trim()).filter(s=>/[\p{L}\d]/u.test(s));
const parts=s=>s.split(/\s*[,:;]\s*(?=\S)|\s+(?=(?:and|but|while|whereas|so|because|et|mais|donc|car|tandis que|alors que|parce que)\s)/i).filter(x=>split(x).length>2);
const terms=new Map;const inGloss=t=>{let r=terms.get(t);if(r)return r;r=Gloss.find(t);if(terms.size>4000)terms.clear();terms.set(t,r);return r};
let ver=-1;
// a sentence as a row of words; two or three words that make one dictionary entry are also seen as one
function read(text,fr){if(ver!==Gloss.ver){terms.clear();ver=Gloss.ver}
  const T=split(text).map((w,i)=>({t:w,f:flat(w),i,n:1})),out=[];
  for(const x of T){x.neg=NEG.test(x.f);x.stop=STOP.has(x.f)||x.neg;x.num=/^\d/.test(x.f)?x.f.replace(',','.'):NUM[x.f];x.k=Words.know(x.f,fr);x.g=inGloss(x.t)}
  if(!fr)for(const x of T)if(!x.stop&&/er$/.test(x.f)&&!/^(?:other|water|number|order|matter|after|never|ever|under|over|paper|power|server|user|computer|letter|member|layer|filter|driver|user|answer|offer|enter|center|together|whether|rather)$/.test(x.f)&&[...x.k.en].some(e=>e!==x.f&&Words.adj(e)))x.more=true;
  const multi=[];for(let n=3;n>1;n--)for(let i=0;i+n<=T.length;i++){const p=T.slice(i,i+n);if(p[0].stop&&p[0].f!=='less'||p[n-1].stop&&n===2&&!/^(?:in|up|out|off|down)$/.test(p[n-1].f)||p.some(x=>x.neg))continue;const t=p.map(x=>x.t).join(' '),k=Words.know(t.toLowerCase(),fr),g=inGloss(t),own=[...g].filter(id=>!p.some(x=>x.g.has(id)));
    if(k.known||own.length)multi.push({t,f:flat(t),i,n,k,g:new Set(own.length?own:g),stop:false,of:p})}
  const extra=T.filter(x=>x.more).map(x=>({t:x.t,f:'more',i:x.i+.5,n:1,k:Words.know('more',false),g:new Set,stop:false,ghost:true}));
  return{T,multi,all:[...multi,...T.filter(x=>!x.stop||x.num!=null),...extra],fr,text}}
const negated=(R,x)=>{let c=0;for(let j=Math.ceil(x.i)-1;j>=0&&c<3;j--){const y=R.T[j];if(y.neg)return true;if(!y.stop)c++}const a=R.T[Math.floor(x.i)+x.n];return R.fr&&!!a&&/^(?:pas|jamais|rien)$/.test(a.f)};
// the ideas of a key point. off: words you said are not needed. eq: words you accepted, {idea:[words]}
const key=x=>x.k?.f||x.f;
function ideas(k,p={}){const fr=Words.isFr(k),R=read(bare(k),fr),used=new Set,L=[];
  for(const x of R.all){if(x.ghost)continue;if(x.n>1){if([...Array(x.n).keys()].some(j=>used.has(x.i+j)))continue;for(let j=0;j<x.n;j++)used.add(x.i+j)}else if(used.has(x.i))continue;L.push(x)}
  L.sort((a,b)=>a.i-b.i);const out=[];
  for(const x of L){if(out.some(y=>{const r=y.x.num!=null||x.num!=null?null:Words.rel(y.x.k,x.k);return y.f===x.f||r?.r==='same'&&r.c<=.2}))continue;
    out.push({x,t:x.t,f:x.f,off:(p.off||[]).includes(x.f)||!(p.on||[]).includes(x.f)&&LIGHT.has(x.f),eq:p.eq?.[x.f]||[],neg:negated(R,x)})}
  // "hardware or software": one of the two is enough
  R.T.forEach((t,i)=>{if(!/^(?:or|ou)$/.test(t.f))return;const run=(from,step)=>{const L=[];let k=from;while(R.T[k]&&/^(?:an?|the|une?|le|la|les|des|l)$/.test(R.T[k].f))k+=step;for(;R.T[k]&&!R.T[k].stop;k+=step){const d=out.find(d=>k>=d.x.i&&k<d.x.i+d.x.n);if(d&&!L.includes(d))L.push(d)}return L};
    const a=run(i-1,-1),b=run(i+1,1);if(a.length&&b.length&&a.length<4&&b.length<4&&!a.some(d=>d.or)){a.forEach((d,k)=>d.or=[i,0,!k]);b.forEach((d,k)=>d.or=[i,1,k===b.length-1])}});
  if(out.length&&out.every(y=>y.off)&&!(p.off||[]).length)out.forEach(y=>y.off=false);
  const halves=!p.whole&&out.length>3?parts(bare(k)).map(t=>t.replace(/^(?:and|but|while|whereas|so|because|et|mais|donc|car)\s+/i,'')):[];
  if(halves.length>1){const P=halves.map(h=>ideas(h,{...p,whole:true})).filter(I=>I.some(d=>!d.off));if(P.length>1&&P.every(I=>I.filter(d=>!d.off).length>1))out.parts=P}
  return Object.assign(out,{R})}
// how a word of the answer stands to an idea
function tie(d,y){if(d.x.num!=null||y.num!=null){if(d.x.num!=null&&y.num!=null)return d.x.num===y.num?{r:'same',c:0}:null}
  for(const e of d.eq)if(e===y.f||y.n===1&&Words.stem(e)===Words.stem(y.f)&&y.f.length>3)return{r:'yours',c:.1};
  for(const id of d.x.g)if(y.g.has(id))return{r:d.x.f===y.f?'same':'glossary',c:.1};
  for(const id of d.x.g)for(const z of y.g)if(Gloss.twins(id).includes(z)&&!d.x.k.f.includes(y.f))return{r:'twin',c:9};
  if(y.stop)return null;return Words.rel(d.x.k,y.k)}
function look(d,R,took=new Set,subj){let b=null,opp=null,twin=null;for(const y of R.all){if(subj?.has(y.f)&&d.f!==y.f&&!/same|glossary|yours/.test(tie(d,y)?.r)||y.of?.some(z=>took.has(z.i))||took.has(y.i))continue;const r=tie(d,y);if(r?.r==='twin'){twin||=y;continue}if(r&&(!b||r.c<b.c||r.c===b.c&&negated(R,b.y)&&!negated(R,y)))b={...r,y};if(!r&&!opp&&Words.against(d.x.k,y.k))opp=y}
  if(!b&&d.x.of){const p=d.x.of.filter(z=>!z.stop).map(z=>look({x:z,eq:[],f:z.f},R,took,subj));if(p.length&&p.every(z=>z.b))b={r:p.sort((m,n)=>n.b.c-m.b.c)[0].b.r,c:Math.max(...p.map(z=>z.b.c)),y:p[0].b.y}}
  return{b,opp,twin}}
const LO=.5,FAR=2.15,SURE=1.75;
// each word of the answer can stand for one idea only: the closest pairs are made first
function weigh(I,R,subj,topic){if(topic&&I.some(d=>!d.off&&!topic.has(d.f)))I=I.filter(d=>!topic.has(d.f));const need=I.filter(d=>!d.off),hit=[],miss=[],took=new Set,free=new Map;
  const span=y=>Array.from({length:y.n},(_,j)=>y.i+j);let left=I.map(d=>({d,l:look(d,R,took,subj)}));
  while(left.length){left.sort((a,b)=>(a.l.b?.c??99)-(b.l.b?.c??99));const{d,l}=left.shift();
    if(l.b&&l.b.c<=FAR){hit.push({d,...l,w:l.b.y,neg:negated(R,l.b.y)!==d.neg});span(l.b.y).forEach(i=>took.add(i));left=left.map(x=>x.l.b&&span(x.l.b.y).some(i=>took.has(i))?{d:x.d,l:look(x.d,R,took,subj)}:x)}else miss.push({d,...l,w:null})}
  for(const g of new Set(I.filter(d=>d.or).map(d=>d.or[0])))for(const side of[0,1])if(hit.some(x=>x.d.or?.[0]===g&&x.d.or[1]===side&&x.d.or[2]&&!x.d.off)){for(let k=miss.length;k--;){const o=miss[k].d.or;if(o?.[0]===g){need.splice(need.indexOf(miss[k].d),1);miss.splice(k,1)}}break}
  const h=hit.filter(x=>!x.d.off),m=miss.filter(x=>!x.d.off);return{need:need.length,hit:h,miss:m,extra:hit.filter(x=>x.d.off),R,share:need.length?h.length/need.length:0}}
// "A does it to B" must not become "B does it to A"
function swapped(I,W,subj){const verb=W.hit.find(x=>x.d.x.k.m&&isAct(x.d.x));if(!verb)return false;const v=verb.w.i,T=W.R.T,after=W.R.T.slice(v+1,v+3).some(x=>/^(?:by|par)$/.test(x.f));if(after)return false;
  const kv=verb.d.x.i,B=W.hit.filter(x=>x!==verb&&x.d.x.i>kv&&isThing(x.d.x)),A=W.hit.filter(x=>x!==verb&&x.d.x.i<kv&&isThing(x.d.x));
  if(A.length&&B.length&&A.every(x=>x.w.i>v)&&B.some(x=>x.w.i<v))return true;
  // "the client provides it to the server", when the question is about the server
  if(subj){const k=T.findIndex(x=>subj.has(x.f)),named=T.slice(Math.max(0,k-3),k).some(x=>/^(?:is|are|be|called|named|known|est|sont|appele|appelee|nomme|nommee)$/.test(x.f));if(k>v&&!named&&T.slice(k-3<0?0:k-3,k).some(x=>/^(?:to|for|from|a|au|aux|pour|de|du)$/.test(x.f))&&T.slice(0,v).some(x=>!x.stop&&!subj.has(x.f)&&isThing(x)))return true}
  if(subj&&!A.some(x=>x.w.i<v)){const s=T.findIndex(x=>subj.has(x.f));if(s>v&&T.slice(0,v).some(x=>!x.stop&&!subj.has(x.f)&&isThing(x))&&!T.slice(0,v).some(x=>PRON.test(x.f)))return true}
  return false}
const senses=x=>[...x.k.m].filter(([,k])=>k<1).length;
const pos=(x,p)=>x.k.pos?.[p];const isAct=x=>/^(?:more|less|moins|fewer)$/.test(x.f)||Words.verb(x.k),isThing=x=>Words.noun(x.k);
// one wording of a point against the answer. rivals: words that belong to the other points or must not be mixed up
function one(I,A,ctx){if(!I.some(d=>!d.off))return{v:null,W:null};let best=null;const RANK={got:0,ask:1,opposite:2,swap:2,none:3};
  const rate=(W,lv)=>{const full=W.hit.length===W.need,near=W.R.all,why=[];
    const opp=W.miss.find(x=>x.opp),bad=W.hit.find(x=>x.neg),twin=W.miss.find(x=>x.twin);let v=full?'got':W.share>=LO?'ask':'none';
    if(full){if(bad){v=lv||I.some(d=>d.neg)?'ask':'opposite';why.push(['not',bad])}
      else if(swapped(I,W,ctx.subj)){v=lv?'ask':'swap';why.push(['swap'])}
      else{const lone=near.filter(y=>!W.hit.some(x=>x.w===y||x.w.of?.includes(y)||y.of?.includes(x.w))),anti=lone.map(y=>W.hit.find(x=>!I.some(d=>d.f===y.f)&&Words.against(x.d.x.k,y.k))&&y).find(Boolean),last=Math.max(...W.hit.map(x=>x.w.i)),riv=lone.find(y=>(lv||y.i<last)&&ctx.rival(y)&&!I.some(d=>d.f===y.f));
        if(anti){v='ask';why.push(['anti',anti])}else if(riv){v='ask';why.push(['rival',riv])}
        const loose=W.hit.filter(x=>x.b.c>SURE);if(loose.length&&v==='got'){v='ask';why.push(['loose',loose])}
        if(lv===2&&v==='got'&&!A.linked)v='ask'}}
    else if(W.share>=.5&&bad&&(isAct(bad.d.x)||isAct(bad.w)||Words.adj(bad.w.f)&&!isThing(bad.w))){v=lv?'ask':'opposite';why.push(['not',bad])}
    else if(W.share>=.6&&swapped(I,W,null)){v=lv?'ask':'swap';why.push(['swap'])}
    else if(opp&&W.hit.length+W.miss.filter(x=>x.opp).length===W.need){v=lv?'ask':'opposite';why.push(['opposite',opp])}
    else if(twin&&W.hit.length+W.miss.filter(x=>x.twin).length===W.need){v=lv?'ask':'opposite';why.push(['twin',twin])}
    return{v,W,lv,why,score:W.share*10-W.hit.reduce((s,x)=>s+x.b.c,0)*.1-lv*.2}};
  for(const[lv,L]of A.levels.entries())for(const R of L){const r=rate(weigh(I,R,ctx.subj,ctx.topic),lv);if(!best||(r.v==='got')!==(best.v==='got')?!best||r.v==='got':r.score>best.score)best=r}
  return best}
// a key point with two halves, "A does this, B does that", is found only if each half is
function test(K,A,ctx={}){const c={topic:ctx.topic,subj:ctx.subj,rival:ctx.rival||(()=>false)},P=K.parts;if(!P)return one(K,A,c);
  const L=P.map((I,i)=>one(I,A,{...c,rival:y=>c.rival(y)||P.some((J,j)=>j!==i&&J.some(d=>d.f===y.f&&!I.some(e=>e.f===y.f)))})).filter(r=>r.v!==null);if(!L.length)return{v:null,W:null};
  const v=L.every(r=>r.v==='got')?'got':L.find(r=>r.v==='opposite'||r.v==='swap')?.v||(L.some(r=>r.v==='got'||r.v==='ask')?'ask':'none'),n=L.reduce((s,r)=>s+r.W.need,0);
  return{v,lv:Math.max(...L.map(r=>r.lv)),why:L.flatMap(r=>r.why),W:{need:n,hit:L.flatMap(r=>r.W.hit),miss:L.flatMap(r=>r.W.miss),extra:L.flatMap(r=>r.W.extra),share:L.reduce((s,r)=>s+r.W.hit.length,0)/n,R:L.sort((a,b)=>b.W.share-a.W.share)[0].W.R}}}
function answer(text){const S=sents(text),fr=Words.isFr(text),P=S.flatMap(s=>{const p=parts(s);return p.length>1?p:[s]}),r=s=>read(s,fr);
  const linked=S.length<4&&S.slice(1).every(s=>PRON.test(flat(split(s)[0]||''))||true&&split(s).slice(0,3).some(w=>S[0].toLowerCase().includes(w.toLowerCase())&&w.length>3));
  return{levels:[P.map(r),S.filter(s=>parts(s).length>1).map(r),S.length>1?[r(text.replace(/\s+/g,' '))]:[]],linked,text}}
/* ---- a whole question ---- */
const sub=q=>new Set(flat(q).split(/[^a-z0-9]+/).filter(w=>w.length>2&&!STOP.has(w)&&!/^(?:difference|explain|describe|define|work|expliquer?|definir|definis)$/.test(w)));
function around(q,j){const P=q.pts,all=p=>[p.k,...(p.say||[])],s=sub(q.q),mine=new Set(all(P[j]).flatMap(k=>ideas(k).map(d=>d.f))),oth=new Set(P.flatMap((p,i)=>i===j?[]:ideas(p.k,p).filter(d=>!d.off).map(d=>d.f)).filter(f=>!mine.has(f)&&!(s.size<=2&&s.has(f)))),own=Gloss.find(q.q+' '+all(P[j]).join(' ')),tw=new Set([...own].flatMap(id=>Gloss.twins(id)));
  const t=topic(q.q);return{subj:s,topic:t?new Set(flat(t).split(/[^a-z0-9]+/).concat(flat(t))):null,rival:y=>oth.has(y.f)||[...y.g].some(g=>tw.has(g)&&!own.has(g))}}
const line=t=>' '+(flat(t).match(/[\p{L}\p{N}]+/gu)||[]).join(' ')+' ';
function point(q,j,A){const p=q.pts[j],X=around(q,j),T=line(A.text),has=t=>line(t).length>4&&T.includes(line(t));
  const yes=(p.say||[]).find(has);if(yes)return{v:'got',exact:true,W:{hit:[],miss:[],need:0,share:1,R:{text:yes,T:[],all:[]}},why:[]};
  const no=(p.trap||[]).find(has);if(no)return{v:'none',trap:no,W:{hit:[],miss:[],need:0,share:0,R:{text:no,T:[],all:[]}},why:[]};
  const L=[p.k,...(p.say||[])].map((k,i)=>{const r=test(ideas(k,p),A,X);return r&&{...r,k,main:!i}}).filter(r=>r&&r.v!==null),main=L.find(r=>r.main),bad=r=>r.v==='opposite'||r.v==='swap';
  let r=L.find(r=>r.v==='got');
  const tr=(p.trap||[]).map(t=>({t,r:test(ideas(t),A,X)})).find(x=>x.r.v==='got'&&x.r.W.need>1&&(!r||x.r.W.need>r.W.need));if(tr)return{...tr.r,v:'none',trap:tr.t};
  if(!r&&main&&bad(main))r=main;
  return r||L.filter(r=>r.v==='ask').sort((a,b)=>b.W.share-a.W.share||b.main-a.main)[0]||L.find(bad)||L.sort((a,b)=>b.W.share-a.W.share)[0]||{v:'none',W:{hit:[],miss:[],need:0,share:0,R:{text:'',T:[],all:[]}},why:[]}}
// words of the answer that stand for nothing yet: you may say what they mean
const lone=(r,A)=>{const used=new Set(r.W.hit.map(x=>x.w.f)),seen=new Set,L=[];for(const R of[r.W.R,...A.levels[1].concat(A.levels[0])])for(const y of R?.all||[])if(!y.ghost&&!used.has(y.f)&&!seen.has(y.f)&&!y.of?.some(z=>used.has(z.f))){seen.add(y.f);L.push(y)}return L.filter(y=>!L.some(z=>z.of?.includes(y))).slice(0,7)};
function mark(q,text){const A=answer(text);return q.pts.map((p,j)=>{const r=point(q,j,A);const X=around(q,j);return{...r,lone:r.v==='got'?[]:lone(r,A).filter(y=>!X.topic?.has(y.f))}})}
// is this line said? used for context and additional information, which never touch the mark
const says=(t,A)=>{const r=test(ideas(t),A,{});return r.v==='got'||r.v==='ask'&&r.W.share>=.6};
// clauses that touch no key point and are not in the full answer either
function beyond(q,A,R){const full=read(q.m||'',Words.isFr(q.m||'')),L=A.levels[0],out=[];
  for(const C of L){const c=C.all.filter(y=>!y.ghost&&!y.of);if(c.length<2||C.T.length<4)continue;if(R.some(r=>r.v!=='none'&&r.W.R?.text===C.text)||R.some(r=>r.trap===C.text))continue;
    const known=y=>q.pts.some(p=>[p.k,...asides(p)].some(k=>ideas(k).some(d=>tie(d,y)?.c<=SURE)))||full.all.some(z=>z.f===y.f||(Words.rel(z.k,y.k)?.c??9)<=1.3);
    if(c.filter(known).length/c.length<.5)out.push(C.text.replace(/^(?:and|but|so|because|et|mais|donc|car)\s+/i,'').replace(/[.!?;,\s]+$/,''))}
  return[...new Set(out.map(t=>t[0].toUpperCase()+t.slice(1)))].slice(0,8)}
const asides=p=>[...(p.ctx||[]),...(p.add||[])];
// what a question asks the definition of: "What is a server?" gives "server"
function topic(q){const t=q.trim().replace(/\s*[?.!]+\s*$/,''),m=/^(?:what(?:'s|\u2019s| is| are)|define|explain what|describe)\s+(?:(?:an?|the)\s+)?(.+?)(?:\s+(?:is|are|in\s+.+))?$/i.exec(t)||/^what does\s+(?:(?:an?|the)\s+)?(.+?)\s+mean$/i.exec(t)||/^(?:qu['\u2019]est[- ]ce qu(?:e|['\u2019])\s*(?:c['\u2019]est qu(?:e|['\u2019])\s*)?|définir|définis|définition d(?:e|['\u2019])\s*)(?:(?:une?|les?|la|des|du)\s+|l['\u2019])?(.+)$/i.exec(t);
  const w=m?.[1].trim();return w&&w.split(/\s+/).length<4&&!/\b(?:difference|role|purpose|point|function of|cause|reason|différence|rôle|but)\b/i.test(w)?w:''}
// the definitions nearest to the answer, the best first. close: enough words agree to call it the same definition
function nearest(defs,q,j,A){const X=around(q,j),L=[];for(const d of defs){const I=ideas(d.t);if(I.filter(x=>!x.off&&!X.topic?.has(x.f)).length<3)continue;const r=test(I,A,X);if(r.v&&r.W.hit.length)L.push({d,r,close:r.W.hit.length>=3&&r.W.share>=.4})}
  return L.sort((a,b)=>b.close-a.close||b.r.W.hit.length*b.r.W.share-a.r.W.hit.length*a.r.W.share)}
// the sentence of an answer that says the most: the one worth remembering
const core=t=>{const S=sents(t);return S.map(x=>[ideas(x).length,x]).sort((a,b)=>b[0]-a[0])[0]?.[1]||t};
// does the answer say enough to be a definition at all?
const full=A=>new Set(A.levels.flat().flatMap(R=>R.all.filter(y=>!y.ghost&&!y.of).map(y=>y.f))).size>=4;
return{ideas,answer,tie,sents,read,negated,test,mark,says,beyond,topic,nearest,full,core,bare}})();
if(typeof module!=='undefined')module.exports=Ideas;
