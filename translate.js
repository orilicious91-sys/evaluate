// French to English, with the translator that is built into the browser. The text stays on this device.
// Chrome and Edge on a computer have it. Chrome on Android has it from version 161.
const Tongue=(()=>{
const PAIR={sourceLanguage:'fr',targetLanguage:'en'},has=()=>'Translator'in self;
const NO='This browser cannot translate by itself.';
const why=e=>typeof e==='string'?e:({NotSupportedError:NO,NotAllowedError:'The browser did not allow the translation. Tap the button again.',NetworkError:'The French language pack could not be downloaded. Check your connection, then try again.',QuotaExceededError:'This text is too long for the translator.'})[e?.name]||'The translation stopped. Try again.';
// 'available', 'downloadable', 'downloading' or 'unavailable'
// some browsers have the name but never answer: after a few seconds that counts as no
const can=async()=>{try{return has()?await Promise.race([Translator.availability(PAIR),new Promise(r=>setTimeout(()=>r('unavailable'),4000))]):'unavailable'}catch{return'unavailable'}};
let T=null;
async function open(say){if(T)return T;if(!has())throw NO;const a=await can();if(a==='unavailable')throw NO;if(a!=='available')say?.('Downloading the French language pack. This happens once.');
  T=await Translator.create({...PAIR,monitor(m){m.addEventListener('downloadprogress',e=>{if(e.loaded<1)say?.(`Downloading the French language pack, ${Math.round(e.loaded*100)}%. This happens once.`)})}});return T}
const close=()=>{try{T?.destroy()}catch{}T=null};
// a phone refuses very long texts, so a paragraph goes in groups of sentences
const cut=t=>{if(t.length<=900)return[t];const out=[''];for(const s of t.match(/[^.!?;]+(?:[.!?;]+\s*|$)/g)||[t]){if(out.at(-1).length+s.length>900&&out.at(-1))out.push('');out[out.length-1]+=s}return out};
const asIs=t=>!/\p{L}{2}/u.test(t);
async function text(t,say){if(asIs(t))return t;const K=await open(say),out=[];for(const p of cut(t))out.push((await K.translate(p.trim())).trim());return out.join(' ')}
return{has,can,text,close,why,NO}})();
// The words of a subject, so that a translation uses the ones of an English textbook: "corps" is a field in maths, not a body.
// They come from terms-fr-en.txt, from the dictionaries you upload and from your own corrections. No AI: it is a list.
const Terms=(()=>{
const SUBJECTS={maths:'Maths',physics:'Physics',computing:'Computer science',chemistry:'Chemistry'};
let base=[],mine=[],index=null,job=null;
const load=get=>job||=(get?get('terms-fr-en.txt'):fetch('terms-fr-en.txt').then(r=>{if(!r.ok)throw Error('terms');return r.text()})).then(t=>{base=read(t);index=null}).catch(e=>{job=null;throw e});
function read(t,dom=''){const L=[];let d=dom;for(const raw of t.split(/\r?\n/)){const s=raw.trim();if(!s||s[0]==='#')continue;const m=/^\[(\w+)\]$/.exec(s);if(m){d=m[1];continue}const i=s.indexOf(' = ');if(i>0)L.push(pair(s.slice(0,i),s.slice(i+3),d))}return L}
// "map, mapping": the first is written, the others are right too. rank 3: yours, 2: a dictionary you gave, 0: the lists of the app, -1: found on the web
const pair=(fr,en,dom='',rank=0)=>{const A=en.split(/\s*[,;\/|]\s*/).map(x=>x.trim()).filter(Boolean);return{fr:fr.trim(),en:A[0]||en.trim(),alt:A.slice(1),dom,rank}};
const own=L=>{mine=L.map(x=>pair(x.fr,x.en,x.dom,x.rank));index=null};
const bare=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/œ/g,'oe').replace(/æ/g,'ae');
// the words of a text with their places
function cut(t){const L=[];for(const m of t.matchAll(/[\p{L}\p{N}]+/gu))L.push({w:bare(m[0]),i:m.index,j:m.index+m[0].length});return L}
const keyOf=t=>cut(t).map(x=>x.w).join(' ');
// "corps", "anneaux", "vecteurs propres": the same word in the plural
const sameW=(w,t)=>w===t||w===t+'s'||w===t+'x'||/al$/.test(t)&&w===t.slice(0,-1)+'ux'||t.length>4&&/s$/.test(t)&&w===t.slice(0,-1);
const SMALL=new Set('les une des aux par pour dans sur avec sans est sont que qui dont ces cet cette son ses leur leurs nous vous ils elles donc alors ainsi mais car tout tous toute toutes plus moins etre avoir fait peut'.split(' '));
// a pair of yours without a subject takes the one the lists give to the same pair
const placed=x=>{if(x.dom)return x;const k=keyOf(x.fr),e=enKey(x.en),S=new Set(base.filter(y=>enKey(y.en)===e&&keyOf(y.fr)===k).map(y=>y.dom));return S.size===1?{...x,dom:[...S][0]}:x};
function table(){if(index)return index;mine=mine.map(placed);index=new Map;for(const[k,L]of[[0,base],[1,mine]])for(const x of L){const W=cut(x.fr).map(y=>y.w);if(!W.length||k&&W.length===1&&(W[0].length<3||SMALL.has(W[0])))continue;const a=W[0].slice(0,3);if(!index.has(a))index.set(a,[]);index.get(a).push({...x,W})}for(const L of index.values())L.sort((a,b)=>b.W.length-a.W.length||b.rank-a.rank);return index}
// which of the translations of a word applies to this subject. A single everyday word needs the right subject; an expression does not
const fits=(x,dom)=>{const here=x.dom===dom||x.rank>0&&!x.dom,many=x.W.length>1;return x.rank===3?here?6:2.5:x.rank===2?here?5:many?2:0:x.rank<0?here&&(dom||many)?3:many?1:0:x.dom===dom&&dom?4:many?1.5:0};
// "borne" is a bound, "borné" is bounded: without accents they look the same, so the exact spelling wins
const spelt=t=>t.toLowerCase().replace(/[’]/g,"'");
function best(L,dom,t){let b=null,n=0;for(const x of L){const f=fits(x,dom);if(f&&f+(t&&spelt(t).startsWith(spelt(x.fr))?.1:0)>n){n=f+(t&&spelt(t).startsWith(spelt(x.fr))?.1:0);b=x}}return b}
// every term of a text: [{i, j, fr, en}], the longest first, never one inside another
function find(t,dom){const T=table(),W=cut(t),out=[];for(let k=0;k<W.length;){let hit=null;const C=(T.get(W[k].w.slice(0,3))||[]).filter(x=>x.W.length<=W.length-k&&x.W.every((w,n)=>sameW(W[k+n].w,w)&&(!n||/^[\s'’\-–]+$/.test(t.slice(W[k+n-1].j,W[k+n].i)))));
    if(C.length){const n=C[0].W.length;for(let l=n;l>0&&!hit;l--){const x=best(C.filter(y=>y.W.length===l),dom,t.slice(W[k].i,W[k+l-1].j));if(x)hit={x,n:l}}}
    if(!hit){k++;continue}const{x,n}=hit;if(x.en==='-'){k+=n;continue}const pl=x.W.some((w,i)=>W[k+i].w!==w&&W[k+i].w.length>=w.length)||/^(?:des|les|ces|ses|leurs|nos|deux|trois|plusieurs|quelques|certains|tous)$/.test(W[k-1]?.w||'')&&/(?:s|x)$/.test(x.W[0]);out.push({i:W[k].i,j:W[k+n-1].j,fr:t.slice(W[k].i,W[k+n-1].j),en:pl?many(x.en):x.en,one:x.en,alt:x.alt});k+=n}return out}
const ODD={matrix:'matrices',basis:'bases',vertex:'vertices',supremum:'suprema',infimum:'infima',maximum:'maxima',minimum:'minima',extremum:'extrema',axis:'axes',nucleus:'nuclei',radius:'radii',hypothesis:'hypotheses',automaton:'automata',locus:'loci',spectrum:'spectra',series:'series',data:'data',hardware:'hardware',software:'software',mathematics:'mathematics',criterion:'criteria',analysis:'analyses',process:'processes',theory:'theories',half:'halves'};
function many(e){const i=e.search(/ (?:of|between|at|in|from|with|above|below) /),a=i>0?e.slice(0,i):e,b=i>0?e.slice(i):'',m=/^(.*?)([\p{L}]+)$/u.exec(a);if(!m)return e;const w=m[2],l=w.toLowerCase();if(ODD[l])return m[1]+ODD[l]+b;if(/(?:ics|ness|ing|ity|ive|ous|ent|ble|ed|al|ite|ex|ave|prime|friction|gravity|motion)$/.test(l)&&!/(?:setting|mapping|ring|spring|string|identity|inequality|probability|moment|coefficient|exponent|integral|interval|ideal|variable|table|derivative|primitive|current|gradient|element|event|segment|tangent|exponential|differential|extremal|complement|displacement|vertex|index)$/.test(l))return e;return m[1]+(/(?:s|x|z|ch|sh)$/.test(l)?w+'es':/[^aeiou]y$/.test(l)?w.slice(0,-1)+'ies':w+'s')+b}
// one word or expression alone
function toEn(fr,dom){const W=cut(fr).map(x=>x.w).filter((w,i)=>i||!/^(?:l|le|la|les|un|une|des|du|d)$/.test(w));if(!W.length)return null;const L=(table().get(W[0].slice(0,3))||[]).filter(x=>x.W.length===W.length&&x.W.every((w,i)=>sameW(W[i],w)));if(!L.length)return null;const b=best(L,dom,fr.replace(/^(?:l['’]|(?:les?|la|une?|des?|du) )/i,''));if(b)return b.en==='-'?null:b;const E=new Set(L.map(x=>x.en));return E.size===1&&!dom&&!E.has('-')?L[0]:null}
const enKey=t=>bare(t).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function toFr(en,dom){const k=enKey(en),A=[...mine,...base].filter(x=>[x.en,...x.alt].some(w=>enKey(w)===k));if(!A.length)return null;return A.find(x=>x.dom===dom)||(new Set(A.map(x=>x.dom)).size===1||A.length===1?A[0]:null)}
// the subject of a text: the one with the most words of its own
function subject(t){const n={};const T=table(),W=cut(t.slice(0,80000)),seen=new Map;for(let k=0;k<W.length;k++)for(const x of T.get(W[k].w.slice(0,3))||[])if(!x.rank&&x.en!=='-'&&x.W.length<=W.length-k&&x.W.every((w,i)=>sameW(W[k+i].w,w))){const id=x.dom+x.fr,c=(seen.get(id)||0)+1;seen.set(id,c);if(c<6)n[x.dom]=(n[x.dom]||0)+(x.W.length>1?3:1)/c}
  const L=Object.entries(n).sort((a,b)=>b[1]-a[1]);return L[0]?.[1]>=3?L[0][0]:''}
const says=(e,x)=>{const E=' '+enKey(e)+' ';return[x.en,x.one,many(x.one),...x.alt,...x.alt.map(many)].some(w=>E.includes(' '+enKey(w)+' '))};
const esc=w=>w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),whole=w=>new RegExp(`(?<![\\p{L}\\p{N}])${esc(w).replace(/[-\s]+/g,'[-\\s]+')}(?![\\p{L}\\p{N}])`,'giu');
// "a internal law" after a change of word: an internal law
const article=t=>t.replace(/(?<![\p{L}])(an?)(\s+)([\p{L}]+)/giu,(m,a,g,w)=>{const v=/^(?:hour|honest|heir)/i.test(w)||/^[aeiou]/i.test(w)&&!/^(?:uni(?!n|mp|d)|eu|one|use|usu|ut[ei])/i.test(w);return w.length<2?m:(v?a[0]+'n':a[0])+g+w});
// what the translator writes for a word alone: "corps" gives "body". Asked once
const alone=new Map;const lit=async(w,say)=>{const k=w.toLowerCase();if(!alone.has(k))alone.set(k,(await Tongue.text(k,say)).replace(/^[\s"“«]+|[\s"”».]+$/g,'').replace(/^(?:the|an?) /i,''));return alone.get(k)};
// a paragraph: translated as it is, then checked against the words of the subject.
// 1. where the translator wrote "body" for "corps", "field" takes its place
// 2. for a word that is still missing, the paragraph is translated again with the English word already in it
// 3. what is still missing is given beside the paragraph
async function para(t,dom,say){const H=find(t,dom);let a=await Tongue.text(t,say);if(!H.length)return{en:a,notes:[]};const lost=(e,L)=>L.filter(x=>!says(e,x));let A=lost(a,H);if(!A.length)return{en:a,notes:[]};
  let done=false;for(const fr of new Set(A.map(x=>x.fr.toLowerCase()))){const L=A.filter(x=>x.fr.toLowerCase()===fr),w=await lit(L[0].fr,say);if(w.length<3||w.toLowerCase()===fr&&/\s/.test(fr)===false&&!whole(w).test(a))continue;const M=a.match(whole(w));if(!M||M.length>L.length)continue;const en=L[0].en;a=a.replace(whole(w),m=>/^\p{Lu}/u.test(m)?en[0].toUpperCase()+en.slice(1):en);done=true}
  if(done)a=article(a);A=lost(a,H);if(!A.length)return{en:a,notes:[]};
  let s=t;for(const x of[...A].sort((p,q)=>q.i-p.i))s=s.slice(0,x.i)+x.en+s.slice(x.j);let b='';try{b=await Tongue.text(s,say)}catch(e){if(e?.name!=='QuotaExceededError')throw e}
  const B=b?lost(b,H):A,ok=b&&b.length>a.length*.5&&b.length<a.length*2&&B.length<A.length,L=ok?B:A;return{en:ok?b:a,notes:[...new Map(L.map(x=>[x.one,{fr:x.fr,en:x.one}])).values()].slice(0,8)}}
// the subject of a list of pairs, from the words the app already knows
const guess=L=>{const n={};for(const[f,e]of L)for(const x of base)if(keyOf(x.fr)===keyOf(f)&&enKey(x.en)===enKey(pair(f,e).en))n[x.dom]=(n[x.dom]||0)+1;const S=Object.entries(n).sort((a,b)=>b[1]-a[1]);return S[0]?.[1]>=2||L.length<6&&S[0]?S[0][0]:''};
// a dictionary of yours: two columns, or one pair per line. It finds by itself which side is French
const frLike=L=>{let f=0,e=0;for(const x of L){if(/[éèêàùçôîœ]|\b(?:de|du|des|la|le|les|une?)\b|(?:eur|tion|ique|ité|aire)\b/i.test(x))f++;if(/\b(?:of|the|to)\b|(?:ing|ness|ity|ment|al|ic|ous)\b/i.test(x)&&!/[éèêàùçôî]/i.test(x))e++}return f-e};
function pairs(rows){let A=rows.map(r=>r.map(x=>String(x||'').trim()).filter(Boolean)).filter(r=>r.length>1).map(r=>[r[0],r[1]]).filter(r=>r.every(x=>x.length<90));if(!A.length)return[];const h=A[0].map(bare),fr=h.findIndex(x=>/^(?:fran|french|fr$)/.test(x)),en=h.findIndex(x=>/^(?:angl|english|en$)/.test(x));let flip;if(fr>=0||en>=0){flip=en===0||fr===1;A=A.slice(1)}else flip=frLike(A.map(r=>r[1]))>frLike(A.map(r=>r[0]));
  const seen=new Set;return A.map(r=>flip?[r[1],r[0]]:r).filter(r=>/\p{L}/u.test(r[0])&&/\p{L}/u.test(r[1])&&!seen.has(keyOf(r[0]))&&seen.add(keyOf(r[0])))}
const lines=t=>t.split(/\r?\n/).map(l=>{for(const s of['\t',';',' = ','=',' → ','→',' : ',' - ',' – ',' — ',','])if(l.includes(s)){const i=l.indexOf(s);return[l.slice(0,i),l.slice(i+s.length).split(s)[0]].map(x=>x.replace(/^["“]|["”]$/g,''))}return[l]});
const search=q=>{const k=enKey(q);if(k.length<2)return[];const hit=x=>enKey(x.fr)===k||[x.en,...x.alt].some(w=>enKey(w)===k),seen=new Set,once=x=>{const i=keyOf(x.fr)+'|'+enKey(x.en)+'|'+x.dom;return!seen.has(i)&&seen.add(i)};table();return[...mine,...base].filter(x=>once(x)&&x.en!=='-'&&(enKey(x.fr).includes(k)||[x.en,...x.alt].some(w=>enKey(w).includes(k)))).sort((a,b)=>hit(b)-hit(a)||b.rank-a.rank||a.fr.length-b.fr.length)};
return{SUBJECTS,load,read,own,find,toEn,toFr,subject,para,many,article,pairs,lines,search,guess,get size(){return base.filter(x=>x.en!=='-').length},get up(){return base.length>0},keyOf}})();
