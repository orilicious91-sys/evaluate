// What words have to do with each other, read from dictionaries written by people: WordNet for English,
// a thesaurus for French, FreeDict and a short list for the two together. No model, only look-ups you can check.
const Words=(()=>{
const FILES=['dict-en.txt','dict-fr.txt','dict-enfr.txt','dict-extra.txt'];
let foe=new Set,same=new Map,syn=[],lem=new Map,kids=null,fr=new Map,f2e=new Map,e2f=new Map,up=false,job=null;
const n36=s=>parseInt(s,36),flat=t=>t.normalize('NFKC').toLowerCase().replace(/[’`´]/g,"'").replace(/œ/g,'oe').normalize('NFD').replace(/\p{M}/gu,'');
function parse([en,frt,...both]){const L=en.split('\n'),n=+L[1];syn=new Array(n);
  for(let i=0;i<n;i++)syn[i]=L[i+2]; // split only when a word is met, so the start stays quick
  for(let i=n+2;i<L.length;i++){const s=L[i],a=s.indexOf('|'),b=s.indexOf('|',a+1);if(a<0)continue;const w=s.slice(0,a),e=s.slice(a+1);lem.has(w)?lem.get(w).push(e):lem.set(w,[e])}
  for(const s of frt.split('\n')){if(!s||s[0]==='#')continue;const a=s.indexOf('|');if(a<0)continue;const w=flat(s.slice(0,a));fr.has(w)?fr.get(w).push(s.slice(a+1)):fr.set(w,[s.slice(a+1)])}
  const add=(m,k,v,first)=>{const x=m.get(k);x?x.includes(v)||(first?x.unshift(v):x.push(v)):m.set(k,[v])};
  both.reverse().forEach(t=>{for(const s of t.split('\n')){if(!s||s[0]==='#')continue;if(s[0]==='!'){const[x,y]=s.slice(1).split(',').map(flat);foe.add(x+'>'+y).add(y+'>'+x);continue}if(s[0]==='='){const L=s.slice(1).split(',').map(flat);L.forEach(x=>same.set(x,L[0]));continue}const[e,f]=s.split('|');for(const x of(f||'').split(',')){add(e2f,flat(e),flat(x));add(f2e,flat(x),flat(e))}}});
  up=true;seen.clear();around.clear();lk.clear()}
const load=get=>job||=Promise.all(FILES.map(get||(async f=>{const r=await fetch(f);if(!r.ok)throw Error(f);return r.text()}))).then(parse).catch(e=>{job=null;throw e});
const S=i=>{let s=syn[i];if(typeof s==='string'){const p=s.split('|'),l=x=>x?x.split(' ').map(n36):[];s=syn[i]={i,pos:p[0],w:p[1].split(',').map(x=>x.toLowerCase()),up:l(p[2]),der:l(p[3]),sim:l(p[4]),ant:p[5]?p[5].split(',').map(x=>x.toLowerCase().split('>')):[]}}return s};
const down=i=>{if(!kids){kids=new Map;syn.forEach((s,j)=>{const u=typeof s==='string'?s.split('|')[2]:s.up.map(x=>x.toString(36)).join(' ');if(u)for(const x of u.split(' ')){const k=n36(x);kids.has(k)?kids.get(k).push(j):kids.set(k,[j])}})}return kids.get(i)||[]};

/* ---- from the word in the sentence to the word in the dictionary ---- */
const IRR=Object.fromEntries(`is be|are be|was be|were be|been be|am be|has have|had have|does do|did do|done do|goes go|went go|gone go|gave give|given give|took take|taken take|made make|got get|gotten get|came come|saw see|seen see|knew know|known know|grew grow|grown grow|threw throw|thrown throw|flew fly|flown fly|drew draw|drawn draw|wrote write|written write|rose rise|risen rise|fell fall|fallen fall|froze freeze|frozen freeze|spoke speak|spoken speak|broke break|broken break|chose choose|chosen choose|held hold|kept keep|left leave|lost lose|meant mean|met meet|paid pay|said say|sold sell|bought buy|brought bring|sent send|built build|spent spend|stood stand|told tell|thought think|found find|felt feel|led lead|ran run|began begin|begun begin|became become|shown show|hidden hide|understood understand|children child|people person|men man|women woman|feet foot|bodies body|axes axis|indices index|indexes index|vertices vertex|data data|phenomena phenomenon|faster fast|less less|better good|worse bad|further far|bigger big|colors colour|color colour|center centre|organised organized|organise organize|harvests harvest`.split('|').map(x=>x.split(' ')));
const FRR=Object.fromEntries(`est être|sont être|était être|étaient être|sera être|soit être|a avoir|ont avoir|avait avoir|fait faire|font faire|faisait faire|peut pouvoir|peuvent pouvoir|permet permettre|permettent permettre|transmet transmettre|transmettent transmettre|soumet soumettre|admet admettre|émet émettre|émettent émettre|met mettre|mettent mettre|va aller|vont aller|vient venir|viennent venir|tient tenir|contient contenir|contiennent contenir|reçoit recevoir|reçoivent recevoir|rend rendre|rendent rendre|répond répondre|répondent répondre|dit dire|voit voir|sait savoir|doit devoir|doivent devoir|prend prendre|prennent prendre|décrit décrire|décrivent décrire|écrit écrire|lit lire|suit suivre|vaut valoir|dépend dépendre|produit produire|produisent produire|conduit conduire|descend descendre|vend vendre|perd perdre|perdent perdre|nulle nul|nuls nul|nulles nul|yeux oeil|cieux ciel|bleue bleu|bleus bleu`.split('|').map(x=>x.split(' ').map(flat)));
const isAdj=w=>(lem.get(w)||[]).some(e=>e[0]==='a'),inEn=w=>lem.has(w),inFr=w=>fr.has(w)||f2e.has(w);
function baseEn(w){const out=new Set;if(IRR[w])out.add(IRR[w]);if(inEn(w))out.add(w);
  const t=(re,...to)=>{if(re.test(w))for(const x of to){const y=w.replace(re,x);if(y.length>1&&inEn(y))out.add(y)}};
  t(/ies$/,'y');t(/(ch|sh|ss|x|z)es$/,'$1');t(/s$/,'');t(/ied$/,'y');t(/([bdglmnprt])\1ed$/,'$1');t(/ed$/,'e','');t(/([bdglmnprt])\1ing$/,'$1');t(/ing$/,'e','');t(/([bdglmnprt])\1e(r|st)$/,'$1');t(/ily$/,'y');t(/ly$/,'');t(/ise(s|d)?$/,'ize$1');t(/isation$/,'ization');t(/our$/,'or');
  if(/e(r|st)$/.test(w))for(const y of[w.replace(/i?e(r|st)$/,m=>m[0]==='i'?'y':''),w.replace(/(r|st)$/,''),w.replace(/([bdgmnpt])\1e(r|st)$/,'$1')])if(y!==w&&isAdj(y))out.add(y); // denser: dense
  return[...out]}
function baseFr(w){const out=new Set;if(FRR[w])out.add(FRR[w]);if(inFr(w))out.add(w);
  const t=(re,...to)=>{if(re.test(w))for(const x of to){const y=w.replace(re,x);if(y.length>1&&inFr(y))out.add(y)}};
  t(/aux$/,'al','au');t(/[sx]$/,'');t(/es?$/,'');t(/(e|es|ent|ons|ez|ais|ait|aient|a|era|erait|ant|ees?|es?|e)$/,'er');t(/(it|is|issent|issait|issant|ie?s?|ira)$/,'ir');t(/(s|t|ent|ait|ant|ue?s?)$/,'re','ir');t(/geons|gea[a-z]*$/,'ger');t(/c[a-z]*$/,'cer');t(/iees?$|ie$|ient$/,'ier');t(/(ele|ette|elle|ere)(s|nt)?$/,m=>m.startsWith('ere')?'erer':m.startsWith('ele')?'eler':'eter');t(/ives?$/,'if');t(/euses?$/,'eux');t(/elles?$/,'el');t(/iennes?$/,'ien');t(/iques?$/,'ique');
  return[...out]}
const FRW=/(?:^|[^\p{L}])(?:le|la|les|des|une?|du|est|sont|qui|que|dans|aux?|avec|pour|sur|ce|cette|il|elle|et|ne|pas|on)(?=[^\p{L}]|$)|[ldnscjq]'|[éèêàçùîôœ]/giu,ENW=/(?:^|[^\p{L}])(?:the|an?|is|are|that|which|of|to|and|in|it|with|for|by|not|its|from|when|has|you)(?=[^\p{L}]|$)/giu;
const isFr=t=>(t.normalize('NFC').match(FRW)||[]).length>(t.match(ENW)||[]).length;
// a word in its sentence: its dictionary forms, and the meanings they can have
const seen=new Map;
function know(w,french){const id=(french?'f ':'e ')+w;let r=seen.get(id);if(r)return r;const f=flat(w),en=new Set,fb=new Set;
  if(french){for(const b of baseFr(f)){fb.add(b);for(const e of(f2e.get(b)||[]).slice(0,4))en.add(e)}if(!fb.size)for(const b of baseEn(f))en.add(b)}
  else{for(const b of baseEn(f))en.add(b);if(!en.size)for(const b of baseFr(f)){fb.add(b);for(const e of(f2e.get(b)||[]).slice(0,4))en.add(e)}}
  const m=new Map; // meaning -> how common it is for this word
  for(const e of en)for(const x of lem.get(e)||[]){const[pos,ids]=x.split('|');ids.split(' ').slice(0,pos==='v'?5:pos==='n'?4:3).forEach((s,k)=>{const i=n36(s);m.has(i)&&m.get(i)<=k||m.set(i,k)})}
  r={w,f,en,fr:fb,m,known:en.size+fb.size>0};if(seen.size>6000)seen.clear();seen.set(id,r);return r}
const stem=w=>flat(w).replace(/(?:ements?|ations?|ation|ingly|ings?|edly|ed|ies|es|s|e|ly|er|ers|or|ors|eur|eurs|euse|ant|ent|ment|ity|ive|al|aux)$/,'').replace(/(.)\1$/,'$1');
// around a word: every meaning within reach, with the reason
const around=new Map;
function reach(a){let R=around.get(a);if(R)return R;R=new Map;const put=(i,r,c)=>{const x=R.get(i);if(!x||x.c>c)R.set(i,{r,c})};
  for(const[i,k]of a.m){const c=k*.05;put(i,'means',1+c);const s=S(i);
    for(const j of s.der)put(j,'means',1.2+c);for(const j of s.sim)put(j,'means',1.5+c);
    if(k<3){for(const j of s.up){put(j,'more general',1.6+c);if(k<2&&s.pos!=='v')for(const l of S(j).up)put(l,'more general',2+c)}
      for(const j of down(i)){put(j,'a kind of',1.4+c);if(k<2&&s.pos==='n')for(const l of down(j))put(l,'a kind of',1.8+c)}}}
  if(around.size>800)around.clear();around.set(a,R);return R}
// how word b of the answer stands to word a of the key point: null, or {r, c} where a small c is close
function rel(a,b){if(a.f===b.f||(same.get(a.f)||a.f)===(same.get(b.f)||b.f))return{r:'same',c:0};for(const x of a.en)if(b.en.has(x))return{r:'same',c:.2};for(const x of a.fr)if(b.fr.has(x))return{r:'same',c:.2};
  if(a.f.length>4&&b.f.length>4&&stem(a.f)===stem(b.f))return{r:'same',c:.4};
  let best=null;const R=reach(a);for(const[i,k]of b.m){const x=R.get(i);if(x&&(!best||x.c+k*.1<best.c))best={r:x.r,c:x.c+k*.1}}
  if(!best||best.c>1.3)for(const x of a.fr)for(const e of fr.get(x)||[]){const L=e.split('|')[1].split(',').map(flat);for(const y of b.fr){const j=L.indexOf(y);if(j>=0&&j<40&&(!best||best.c>1.3))best={r:'means',c:1.3}}}
  return best}
function against(a,b){for(const x of[a.f,...a.en,...a.fr])for(const y of[b.f,...b.en,...b.fr])if(foe.has(x+'>'+y))return true;for(const i of a.m.keys())for(const[x,y]of S(i).ant)if(a.en.has(x)&&b.en.has(y))return true;return false}
// some of the words the dictionaries accept for this one, the closest first
function near(a){const L=[],first=[...a.m].find(([,k])=>!k)?.[0],pos=first==null?'':S(first).pos;for(const[i,x]of[...reach(a)].sort((m,n)=>m[1].c-n[1].c))if(x.c<=1.75&&S(i).pos===pos)for(const w of S(i).w)if(!a.en.has(w)&&!L.includes(w))L.push(w);for(const x of a.fr)for(const e of(fr.get(x)||[]).slice(0,1))for(const w of e.split('|')[1].split(',').slice(0,8))if(!L.includes(w))L.splice(Math.min(L.length,4),0,w);return L.slice(0,10)}
let gl=null,GT=null;const lk=new Map;
// the definitions themselves, as facts: "lava" is explained with "magma", so the two are linked
const glosses=get=>{gl||=(get?get('gloss-en.txt'):fetch('gloss-en.txt').then(r=>{if(!r.ok)throw 0;return r.text()})).then(t=>GT=t.split('\n')).catch(e=>{gl=null;throw e});return gl};
// what you wrote in your glossary links words in the same way: {word: text}
let OWN=new Map;const own=L=>{OWN=new Map;for(const[w,t]of L){const k=flat(w);OWN.set(k,(OWN.get(k)||'')+' '+t)}lk.clear()};
function inside(a){let L=lk.get(a);if(L)return L;L=new Map;if(OWN.size)for(const w of new Set([a.f,...a.en,...a.fr]))if(OWN.has(w))for(const x of flat(OWN.get(w)).match(/[a-z]{3,}/g)||[])for(const b of[x,...baseEn(x)])if(!L.has(b))L.set(b,'“'+w+'” in your glossary');if(GT)for(const[i,k]of a.m)if(k<3)for(const w of flat(GT[i]||'').match(/[a-z]{3,}/g)||[])for(const b of baseEn(w))if(!L.has(b))L.set(b,i);if(lk.size>1500)lk.clear();lk.set(a,L);return L}
function linked(a,b,common){if(!GT&&!OWN.size)return null;const A=inside(a),B=inside(b);for(const y of b.en)if(A.has(y)&&!common.has(y))return{by:[...a.en][0],w:y,i:A.get(y)};for(const x of a.en)if(B.has(x)&&!common.has(x))return{by:[...b.en][0],w:x,i:B.get(x)};return null}
const explain=l=>typeof l.i==='string'?l.i:GT?.[l.i]||'';
// the meanings of a word in the dictionary that travels with the app
async function define(word,get){await load();let G;try{G=await glosses(get)}catch{throw'The dictionary could not be opened.'}
  const out=[],w=flat(word).trim(),T=[w,...baseEn(w),...(f2e.get(w)||[]).slice(0,2)];for(const x of new Set(T))for(const e of lem.get(x)||[]){const[pos,ids]=e.split('|');ids.split(' ').forEach((s,k)=>{const i=n36(s);if(!out.some(o=>o.i===i))out.push({i,word:x,pos,k,s:G[i],syn:S(i).w.filter(y=>y!==x)})})}
  return out.slice(0,12)}
// can this word be an action, or a thing, in its first meanings?
const kind=(a,p)=>{for(const[i,k]of a.m)if(k<2&&S(i).pos===p)return true;return false};
// the broad family of a thing, by climbing the dictionary: a person, an animal, an object, a place
const TOP={person:'person',animal:'animal',artifact:'object',structure:'object',device:'object',location:'place',region:'place'};
const family=a=>{const out=new Set;for(const[i,k]of a.m){if(k||S(i).pos!=='n')continue;let L=[i];for(let d=0;d<14&&L.length;d++){for(const j of L)for(const w of S(j).w)if(TOP[w])out.add(TOP[w]);L=L.flatMap(j=>S(j).up)}}return out};
return{load,own,near,family,glosses,linked,explain,adj:isAdj,verb:a=>kind(a,'v'),noun:a=>kind(a,'n'),get up(){return up},know,rel,against,isFr,flat,define,stem,inEn,has:w=>know(w,false).known||know(w,true).known,FILES}})();
if(typeof module!=='undefined')module.exports=Words;
