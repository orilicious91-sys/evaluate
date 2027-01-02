// The rules of a space: a small language of things, arrows and numbers, written close to the way a maths book writes them. No AI here, only calculation.
// w = u + v              makes w              f(v) = 2v           makes a function         S = span(u, v)   makes a line, a plane or the whole space
// apple.pos = u + v      a thing follows      each a, b: a.acc = …  a law for every thing   when touch(a, b): a.colour = red   something that happens
// u + v = v + u          says something, and the app tests it here and in hundreds of other cases
const Rules=(()=>{
class Bad extends Error{constructor(m,name){super(m);this.need=name}}
const bad=(m,n,kind)=>{const e=new Bad(m,n);e.kind=kind;throw e},isV=Array.isArray,isN=x=>typeof x==='number',isS=x=>!!x?.span,isB=x=>typeof x==='boolean',isC=x=>!!x?.rgb;
// a thing seen from a rule: it answers questions about itself
class Obj{constructor(name,prop,o={}){this.name=name;this.prop=prop;Object.assign(this,o)}}const isO=x=>x instanceof Obj,obj=(n,f,o)=>new Obj(n,f,o);const host={};
const FN={dot:2,cross:2,norm:1,sqrt:1,sin:1,cos:1,tan:1,abs:1,exp:1,ln:1,min:2,max:2,rotate:[2,3],proj:2,span:[1,3],if:3,angle:2,dist:2,gap:2,touch:2,rgb:3,mix:3,far:2,farthest:2,overlap:2,colourgap:2,width:2},CONST={pi:Math.PI,'π':Math.PI,deg:Math.PI/180,'°':Math.PI/180};
const COL={red:'#d2423a',orange:'#e07b2c',yellow:'#e6c229',green:'#3f9a5f',blue:'#3a6fc4',purple:'#8f56ab',pink:'#dd7fa6',brown:'#7d5233',black:'#1c1c1c',white:'#ffffff',grey:'#8b8b8b',gray:'#8b8b8b'},WORD=new Set(['t','in','each','when','within','and','or','not']),hexOf=c=>'#'+c.rgb.map(x=>Math.round(255*Math.max(0,Math.min(1,x))).toString(16).padStart(2,'0')).join(''),colour=h=>({rgb:[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255)});
const kept=n=>Object.hasOwn(FN,n)||Object.hasOwn(CONST,n)||WORD.has(n);
/* ---------- reading ---------- */
function words_(s){const L=[],re=/\s*(?:(\d+(?:\.\d+)?|\.\d+)|(\p{L}[\p{L}\d_]*['′]*)|(<=|>=|!=|==|[-+*/^(),.|=<>·×−≤≥≠∈°%]))/uy;let i=0;s=s.trimEnd();const same={'−':'-','<=':'≤','>=':'≥','!=':'≠','==':'='};
  while(i<s.length){re.lastIndex=i;const m=re.exec(s);if(!m)bad(`I cannot read “${s.slice(i).trim()[0]}”.`);i=re.lastIndex;if(m[1])L.push({k:'num',v:+m[1]});else if(m[2])L.push(m[2]==='in'?{k:'op',v:'∈'}:/^(within|and|or|not)$/.test(m[2])?{k:'op',v:m[2]}:{k:'name',v:m[2].replace(/′/g,"'")});else if(m[3]==='°')L.push({k:'name',v:'°'});else L.push({k:'op',v:same[m[3]]||m[3]})}return L}
const REL=['=','<','>','≤','≥','≠','∈'];
// fun: says whether a name is a function of this space
function parse(s,fun=()=>false){const L=words_(s);let i=0,bars=0;if(!L.length)bad('Nothing written yet.');
  const at=v=>L[i]?.k==='op'&&L[i].v===v,eat=v=>at(v)?(i++,true):false,want=(v,m)=>eat(v)||bad(m);
  const sum=()=>{let a=prod();for(;;){if(eat('+'))a={k:'bin',o:'+',a,b:prod()};else if(eat('-'))a={k:'bin',o:'-',a,b:prod()};else return a}};
  const starts=()=>L[i]&&(L[i].k!=='op'||at('(')||at('|')&&!bars);
  const prod=()=>{let a=sign();for(;;){const o=['*','/','·','×'].find(at);if(o){i++;a={k:'bin',o,a,b:sign()}}else if(starts())a={k:'bin',o:'*',a,b:pow()};else return a}};
  const sign=()=>eat('-')?{k:'neg',a:sign()}:eat('+')?sign():pow();
  const pow=()=>{const a=post();return eat('^')?{k:'bin',o:'^',a,b:sign()}:a};
  const post=()=>{let a=one();for(;;){if(at('%')){i++;a={k:'pct',a};continue}if(!at('.'))return a;i++;const n=L[i];if(n?.k!=='name')bad('After a dot, write what you want to know, like pos, width or x.');i++;a={k:'prop',a,n:n.v}}};
  const list=end=>{const A=[];if(eat(end))return A;do A.push(any());while(eat(','));want(end,'A bracket is not closed.');return A};
  const one=()=>{const x=L[i];if(!x)bad('The rule stops too early.');
    if(x.k==='num'){i++;return{k:'num',v:x.v}}
    if(x.k==='name'){i++;if(at('(')&&(Object.hasOwn(FN,x.v)||fun(x.v))){i++;return{k:'call',f:x.v,a:list(')')}}return{k:'name',v:x.v}}
    if(eat('(')){const b=bars;bars=0;const A=list(')');bars=b;return A.length===1?A[0]:A.length===2||A.length===3?{k:'vec',a:A}:bad('Write an arrow with three numbers, like (1, 2, 0).')}
    if(eat('|')){bars++;const a=sum();want('|','A bar is not closed.');bars--;return{k:'call',f:'norm',a:[a]}}
    bad(`“${x.v}” cannot stand there.`)};
  const cmp=()=>{if(eat('not'))return{k:'not',a:cmp()};const a=sum(),r=REL.find(at);if(!r)return a;i++;const b=sum();let w=null;if(eat('within'))w=sum();if(REL.find(at))bad('One rule can hold only one sign like = or <.');return{k:'cmp',r,a,b,w}};
  const all=()=>{let a=cmp();while(eat('and'))a={k:'and',a,b:cmp()};return a},any=()=>{let a=all();while(eat('or'))a={k:'or',a,b:all()};return a};
  const e=any();if(i<L.length)bad(`“${L[i].v}” cannot stand there.`);return e.k==='cmp'?{e,l:e.a,r:e.r,q:e.b,w:e.w}:{e,l:e,yes:['and','or','not'].includes(e.k)||e.k==='call'&&e.f==='touch'}}
const HEAD=/^\s*(\p{L}[\p{L}\d_]*['′]*)\s*\(\s*(\p{L}[\p{L}\d_]*(?:\s*,\s*\p{L}[\p{L}\d_]*)*)\s*\)\s*=(?!=)([^]*)$/u,NAMED=/^\s*(\p{L}[\p{L}\d_]*['′]*)\s*=(?!=)([^]*)$/u;
/* ---------- calculating ---------- */
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.sqrt(dot(a,a)),mul=(k,a)=>a.map(x=>k*x),add=(a,b)=>a.map((x,i)=>x+b[i]);
// turns v around n by an angle
function rotate(v,g,n=[0,0,1]){const L=len(n);if(!L)bad('The arrow to turn around has no length.');const k=mul(1/L,n),c=Math.cos(g),s=Math.sin(g);return add(add(mul(c,v),mul(s,cross(k,v))),mul(dot(k,v)*(1-c),k))}
// independent directions among some arrows
function basis(A){const B=[];for(const a of A){let r=a;for(const b of B)r=add(r,mul(-dot(r,b),b));for(const b of B)r=add(r,mul(-dot(r,b),b));if(len(r)>1e-7*(1+len(a)))B.push(mul(1/len(r),r))}return B}
const inside=(v,S)=>{let r=v;for(const b of S.span)r=add(r,mul(-dot(r,b),b));return len(r)<=1e-6*(1+len(v))};
const what=x=>isV(x)?'an arrow':isS(x)?'a span':isB(x)?'a yes or no':isC(x)?'a colour':isO(x)?`the thing ${x.name}`:'a number';
const own=(a,b)=>{for(const x of[a,b]){if(isO(x))bad(`${x.name} is a thing. Say what you want of it, like ${x.name}.pos or ${x.name}.width.`);if(isB(x)||isC(x))bad(`${what(x)[0].toUpperCase()+what(x).slice(1)} cannot be used in a calculation.`)}};
function bin(o,a,b){own(a,b);if(isS(a)||isS(b))bad('A span cannot be used in a calculation. Write: w in S.');
  if(o==='+'||o==='-'){if(isV(a)!==isV(b))bad('A number and an arrow cannot be '+(o==='+'?'added.':'subtracted.'));return isV(a)?add(a,o==='+'?b:mul(-1,b)):o==='+'?a+b:a-b}
  if(o==='^'){if(isV(a)||isV(b))bad('An arrow has no power. For its length squared, write u · u.');return a**b}
  if(o==='/'){if(isV(b))bad('Nothing can be divided by an arrow.');return isV(a)?mul(1/b,a):a/b}
  if(isV(a)&&isV(b)){if(o==='·')return dot(a,b);if(o==='×')return cross(a,b);bad('Two arrows multiply in two ways. dot(u, v) gives a number, cross(u, v) gives an arrow.')}
  return isV(a)?mul(b,a):isV(b)?mul(a,b):a*b}
function call(f,A){const n=FN[f],ok=isN(n)?A.length===n:A.length>=n[0]&&A.length<=n[1];if(!ok)bad(`${f} needs ${isN(n)?n:n[0]+' to '+n[1]} ${n===1?'thing':'things'} in its brackets.`);
  const v=i=>isV(A[i])?A[i]:bad(`${f} needs an arrow, and got ${what(A[i])}.`),k=i=>isN(A[i])?A[i]:bad(`${f} needs a number, and got ${what(A[i])}.`);
  const vec=i=>isO(A[i])?A[i].prop('pos'):v(i),sol=i=>A[i]?.solid?A[i].solid():bad(`${f} needs two things.`),grp=i=>A[i]?.group?A[i].group():bad(`${f} compares two things. Use it in a comparison, with mine and model.`),known=(x,m)=>Number.isNaN(x)?bad(m):x,col=i=>isC(A[i])?A[i]:bad(`${f} needs a colour, and got ${what(A[i])}.`),HOLE='One of them is not closed, so it has no volume.';
  switch(f){case'dist':return len(add(vec(0),mul(-1,vec(1))));case'angle':{const d=i=>isO(A[i])?A[i].prop('dir'):v(i),a=d(0),b=d(1),l=len(a)*len(b);return l?Math.acos(Math.max(-1,Math.min(1,dot(a,b)/l))):bad('An arrow without length has no direction.')}case'gap':return host.gap(sol(0),sol(1));case'touch':return host.gap(sol(0),sol(1),.02)<=.02;case'far':case'farthest':case'colourgap':return host[f](grp(0),grp(1));case'overlap':return known(host.overlap(grp(0),grp(1)),HOLE);case'width':return grp(0).slice(k(1));case'rgb':return{rgb:[k(0),k(1),k(2)]};case'mix':{const a=col(0).rgb,b=col(1).rgb,m=Math.max(0,Math.min(1,k(2)));return{rgb:a.map((x,i)=>x+m*(b[i]-x))}}case'dot':return dot(v(0),v(1));case'cross':return cross(v(0),v(1));case'norm':return isV(A[0])?len(A[0]):Math.abs(k(0));case'rotate':return rotate(v(0),k(1),A.length>2?v(2):undefined);case'proj':{const d=dot(v(1),v(1));return d?mul(dot(v(0),v(1))/d,v(1)):bad('The arrow to project on has no length.')}
    case'span':return{span:basis(A.map((_,i)=>v(i)))};case'ln':return Math.log(k(0));case'min':return Math.min(k(0),k(1));case'max':return Math.max(k(0),k(1));default:return Math[f](k(0))}}
function run(e,U){const yes=x=>isB(x)?x:bad(`A yes or no is needed there, like touch(a, b) or a.x > 1, and not ${what(x)}.`);switch(e.k){case'num':return e.v;case'name':return U.get(e.v);case'pct':{const a=run(e.a,U);return isN(a)?a/100:bad('Only a number can have %.')}case'neg':{const a=run(e.a,U);own(a);return isV(a)?mul(-1,a):isN(a)?-a:bad('A span has no opposite.')}case'bin':return bin(e.o,run(e.a,U),run(e.b,U));
  case'prop':{const a=run(e.a,U);if(isO(a))return a.prop(e.n);if(!isV(a))bad(`${what(a)[0].toUpperCase()+what(a).slice(1)} has nothing called ${e.n}.`);const i='xyz'.indexOf(e.n);return e.n.length===1&&i>=0?a[i]:bad('After a dot, an arrow has only x, y or z.')}
  case'vec':{const A=e.a.map(x=>{const v=run(x,U);return isN(v)?v:bad('An arrow is written with numbers, like (1, 2, 0).')});return[A[0],A[1],A[2]??0]}
  case'cmp':return holds(e.r,run(e.a,U),run(e.b,U),e.w&&run(e.w,U),e.w?.k==='pct');case'not':return!yes(run(e.a,U));case'and':return yes(run(e.a,U))&&yes(run(e.b,U));case'or':return yes(run(e.a,U))||yes(run(e.b,U));
  case'call':{if(e.f==='if'){if(e.a.length!==3)bad('if needs three things: a question, then what to use when it is true, and when it is not.');return run(e.a[yes(run(e.a[0],U))?1:2],U)}const A=e.a.map(x=>run(x,U));return Object.hasOwn(FN,e.f)?call(e.f,A):U.fun(e.f)(A)}}}
const flat=x=>isV(x)?x:[x],fine=x=>isS(x)||isB(x)||isO(x)||flat(isC(x)?x.rgb:x).every(Number.isFinite),off=(a,b)=>isV(a)?len(add(a,mul(-1,b))):Math.abs(a-b),sizeOf=a=>isV(a)?len(a):Math.abs(a);
function holds(r,a,b,w=null,pct=false){if(isO(a)||isO(b))own(a,b);if(isB(a)||isB(b)||isC(a)||isC(b)){if(what(a)!==what(b)||!'=≠'.includes(r))bad(`${what(a)[0].toUpperCase()+what(a).slice(1)} and ${what(b)} cannot be compared that way.`);const q=isB(a)?a===b:a.rgb.every((x,i)=>Math.abs(x-b.rgb[i])<.004);return r==='='?q:!q}if(r==='∈'){if(!isV(a)||!isS(b))bad('Write an arrow, then “in”, then a span: w in S.');return inside(a,b)}if(isS(a)||isS(b)){if(!isS(a)||!isS(b)||!'=≠'.includes(r))bad('A span can only be compared with a span.');const q=a.span.length===b.span.length&&a.span.every(v=>inside(v,b));return r==='='?q:!q}
  if(isV(a)!==isV(b))bad('One side is a number and the other side is an arrow.');if(isV(a)&&r!=='='&&r!=='≠')bad('Arrows have no order. Compare their lengths: |u| < |v|.');if(w!=null){if(!isN(w)||r!=='=')bad('“within” goes after =, with a number: … = … within 10%.');return off(a,b)<=(pct?w*sizeOf(b):w)*(1+1e-9)}const A=flat(a),B=flat(b),d=Math.max(...A.map((x,i)=>Math.abs(x-B[i]))),near=d<=1e-7*(1+Math.max(...A.map(Math.abs),...B.map(Math.abs)));
  return r==='='?near:r==='≠'?!near:r==='<'?a<b&&!near:r==='>'?a>b&&!near:r==='≤'?a<b||near:a>b||near}
/* ---------- a whole space ---------- */
// what: {base: {name: arrow or number}, things: [{n, p, s, q, c, seen, f}], more: {name: thing that only answers}, rules: [{id, s}]}
const NM='\\p{L}[\\p{L}\\d_]*[\'′]*',EACH=new RegExp(`^\\s*each\\s+(${NM})(?:\\s*,\\s*(${NM}))?\\s*:([^]*)$`,'u'),WHEN=/^\s*when\s([^:]*):([^]*)$/u,PROP=new RegExp(`^\\s*(${NM})\\s*\\.\\s*(\\p{L}[\\p{L}\\d_]*)\\s*=(?!=)([^]*)$`,'u'),tidy=n=>n.replace(/′/g,"'"),SIDE={width:0,depth:1,height:2},ALIAS={color:'colour',position:'pos',place:'pos',speed:'vel',velocity:'vel',acceleration:'acc'},propOf=n=>ALIAS[n]||n,BUILT=new Set(['pos','size','width','depth','height','turn','colour','vel','acc','seen']);
const ASK='One rule can hold only one sign like = or <.';
function read(X,rules){const base=X.base||{},T=new Map((X.things||[]).map(x=>[x.n,x])),more=X.more||{},isT=n=>T.has(n),seen=new Set([...Object.keys(base),...T.keys(),...Object.keys(more)]),funs=new Map,defs=new Map,drive=new Map,force=new Map,when=[],out=[];
  for(const{id,s}of rules){const m=HEAD.exec(s);if(m){const n=tidy(m[1]);if(kept(n)||seen.has(n)||funs.has(n))continue;funs.set(n,{id,p:m[2].split(',').map(x=>x.trim()),s:m[3]})}}
  const isF=n=>funs.has(n),value=s=>{if(!s.trim())bad('The rule stops too early.');const e=parse(s,isF);if(e.r)bad(ASK);return e.l};
  const aim=(n,k)=>{k=propOf(k);if(/^[xyz]$/.test(k))bad(`Give the whole place at once: ${n}.pos = (1, 2, 0).`);return k};
  const bind=(V)=>V.length===1?[...T.keys()].map(n=>({[V[0]]:n})):V.length===2?[...T.keys()].flatMap(a=>[...T.keys()].filter(b=>b!==a).map(b=>({[V[0]]:a,[V[1]]:b}))):[{}];
  const give=(r,n,k,e,b,each)=>{if(k==='acc'){(force.get(n)||force.set(n,[]).get(n)).push({id:r.id,e,b});return}const q=n+'.'+k,o=drive.get(q);if(o){if(o.each&&!each){drive.set(q,{id:r.id,e,b,each});return}if(each&&!o.each)return;bad(each&&o.id===r.id?`With two letters, only acc can add up. For one thing, write: each a: a.${k} = …`:`Another rule already gives ${n} its ${k}.`)}drive.set(q,{id:r.id,e,b,each})};
  const sets=(s,V)=>s.split(';').filter(x=>x.trim()).map(x=>{const m=PROP.exec(x);if(m){const n=tidy(m[1]);if(!V.includes(n)&&!isT(n))bad(more[n]||Object.hasOwn(base,n)?`${n} cannot change that way.`:`“${n}” is not in this space yet.`,more[n]||Object.hasOwn(base,n)?undefined:n,'thing');return{n,k:aim(n,m[2]),e:value(m[3])}}const q=NAMED.exec(x),n=q&&tidy(q[1]);if(!q)bad('After the colon, say what changes: ball.vel = (0, 0, 1).');if(!Object.hasOwn(base,n))bad(defs.has(n)?`Another rule already makes ${n}.`:`“${n}” is not in this space yet.`,defs.has(n)?undefined:n);return{n,k:null,e:value(q[2])}});
  for(const{id,s}of rules){const r={id,s};out.push(r);try{let V=[],body=s;const E=EACH.exec(s);if(E){V=[E[1],E[2]].filter(Boolean).map(tidy);body=E[3];const no=V.find((x,i)=>kept(x)||seen.has(x)||V.indexOf(x)!==i);if(no)bad(`“${no}” already has a meaning here. Choose another letter after “each”.`);if(!body.trim())bad('After the colon, write the law: each a: a.acc = (0, 0, −1).')}
    if(/^\s*when\b/.test(body)){const w=WHEN.exec(body);if(!w)bad('Write: when touch(a, b): a.colour = red.');const c=parse(w[1],isF),L=sets(w[2],V);if(!L.length)bad('After the colon, say what changes: ball.vel = (0, 0, 1).');for(const b of bind(V))when.push({id,c:c.e,L,b,was:false});Object.assign(r,{kind:'when',V,c});continue}
    const m=HEAD.exec(body),n=!E&&m&&tidy(m[1]);if(n&&funs.get(n)?.id===id){const f=funs.get(n);f.e=parse(f.s,isF);if(f.e.r)bad(ASK);const twice=f.p.find((x,i)=>f.p.indexOf(x)!==i||kept(x));if(twice)bad(`“${twice}” cannot be used there. Choose another letter.`);Object.assign(r,{kind:'fun',name:n,p:f.p});continue}
    const P=PROP.exec(body),pn=P&&tidy(P[1]);if(P&&(E?V[0]===pn:isT(pn))&&!/\bwithin\b/.test(P[3])){const k=aim(pn,P[2]),x=parse(P[3],isF),e=k==='seen'||!x.r?x.e:bad(ASK);Object.assign(r,{kind:E?'law':'set',name:pn,prop:k,V});for(const b of bind(V))give(r,b[pn]||pn,k,e,b,!!E);continue}
    if(E)bad(`After the colon, write what changes for ${V[0]}: each ${V.join(', ')}: ${V[0]}.acc = …`);
    if(P&&!seen.has(pn)&&!defs.has(pn)&&!isF(pn)&&!rules.some(q=>q.id!==id&&tidy(NAMED.exec(q.s)?.[1]||'')===pn))bad(`“${pn}” is not in this space yet.`,pn,'thing');
    const d=NAMED.exec(body),k=d&&tidy(d[1]);if(k){if(kept(k))bad(`“${k}” already has a meaning here. Choose another name.`);if(!seen.has(k)&&!isF(k)){const e=value(d[2]);seen.add(k);defs.set(k,{id,e});Object.assign(r,{kind:'def',name:k});continue}}
    const e=parse(body,isF);if(!e.r&&!e.yes)bad('Give it a name, like w = '+s.trim()+', or compare two things.');Object.assign(r,{kind:'say',e})}catch(x){if(!(x instanceof Bad))throw x;Object.assign(r,{kind:'err',err:x.message,need:x.need,needs:x.kind})}}
  return{out,funs,defs,drive,force,when,base,T,more}}
// how each thing is at the start
const first=T=>new Map([...T.values()].map(x=>[x.n,{p:[...x.p],s:[...x.s],q:[...(x.q||[0,0,0])],c:x.c,seen:x.seen!==false,v:[0,0,0],own:{}}]));
const need_=(k,v)=>{const no=w=>bad(`${k} must be ${w}, and not ${what(v)}.`);if(k==='pos'||k==='vel'||k==='acc')return isV(v)?v:no('an arrow');if(k==='size'||k in SIDE)return isN(v)?Math.max(1e-3,v):no('a number');if(k==='colour')return isC(v)?v:no('a colour');if(k==='seen')return isB(v)?v:no('a yes or no');if(k==='turn')return isN(v)?[0,0,v]:isV(v)?v:no('an angle');return isO(v)||isS(v)?no('a number, an arrow or a colour'):v};
// the values of the names, each worked out once. S: how the things are now
function env(R,base,t,S,uses){const{funs,defs,drive,force,T,more}=R,memo=new Map,busy=new Set;
  const once=(key,f,round)=>{if(memo.has(key))return memo.get(key);if(busy.has(key))bad(round);busy.add(key);try{const v=f();memo.set(key,v);return v}finally{busy.delete(key)}};
  const U={fun:n=>A=>{const f=funs.get(n);if(!f?.e)bad(`The rule of ${n} has a mistake.`);if(A.length!==f.p.length)bad(`${n} needs ${f.p.length} ${f.p.length===1?'thing':'things'} in its brackets.`);if(busy.size>60)bad(`${n} calls itself without end.`);const k=Symbol();busy.add(k);try{return run(f.e.l,{...U,get:x=>f.p.includes(x)?A[f.p.indexOf(x)]:U.get(x)})}finally{busy.delete(k)}},
    get(n){if(Object.hasOwn(CONST,n))return CONST[n];if(n==='t'){uses?.add('t');return t}if(Object.hasOwn(base,n)){uses?.add(n);return base[n]}if(T.has(n))return thing(n);if(Object.hasOwn(more,n))return more[n];const d=defs.get(n);if(d)return once(n,()=>run(d.e,U),`${n} depends on itself.`);if(Object.hasOwn(COL,n)&&!funs.has(n))return colour(COL[n]);bad(funs.has(n)?`${n} is a function: write ${n}(…).`:`“${n}” is not in this space yet.`,funs.has(n)?undefined:n)}};
  const inn=b=>b&&Object.keys(b).length?{...U,get:n=>Object.hasOwn(b,n)?thing(b[n]):U.get(n)}:U;U.in=inn;
  const thing=n=>new Obj(n,k=>prop(n,k),{solid:()=>({f:T.get(n).f,p:prop(n,'pos'),s:sides(n),q:turn(n),n,soft:!!T.get(n).soft})});
  const driven=(n,k)=>{const d=drive.get(n+'.'+k);return d&&{v:need_(k,run(d.e,inn(d.b)))}};
  const sides=n=>once(n+' sides',()=>{let s=S.get(n).s;const a=driven(n,'size');if(a)s=mul(a.v/Math.max(...s),s);return s.map((x,i)=>driven(n,['width','depth','height'][i])?.v??x)},`The size of ${n} depends on itself.`);
  const turn=n=>once(n+' turn',()=>{const d=driven(n,'turn');return d?d.v.map(x=>x*180/Math.PI):S.get(n).q},`The turn of ${n} depends on itself.`);
  function prop(n,k){k=propOf(k);const o=S.get(n),i=k.length===1?'xyz'.indexOf(k):-1;if(i>=0)return prop(n,'pos')[i];if(k==='size')return Math.max(...sides(n));if(k in SIDE)return sides(n)[SIDE[k]];if(k==='turn')return turn(n)[2]*Math.PI/180;
    return once(n+'.'+k,()=>{if(k==='acc')return(force.get(n)||[]).reduce((a,f)=>add(a,need_('acc',run(f.e,inn(f.b)))),[0,0,0]);const d=driven(n,k);if(d)return d.v;if(k==='pos'){uses?.add(n+'.pos');return o.p}if(k==='vel')return o.v;if(k==='colour')return colour(o.c);if(k==='seen')return o.seen;if(Object.hasOwn(o.own,k))return o.own[k];return bad(`${n} has no ${k} yet. You can give it one: ${n}.${k} = 1`)},`${n}.${k} depends on itself.`)}
  U.prop=prop;U.sides=sides;U.turn=turn;return U}
const guard=(r,f)=>{try{return f()}catch(x){if(!(x instanceof Bad)&&!(x instanceof RangeError))throw x;Object.assign(r,{was:r.kind,kind:'err',err:x instanceof Bad?x.message:'This rule calls itself without end.',need:x.need,needs:x.kind});return null}};
const NOVAL='This has no value here, for example because of a division by zero.';
// works out every rule once, for the screen
function look(R,base,t,S,hits){for(const r of R.out){if(r.kind==='err')continue;const uses=r.uses=new Set,U=env(R,base,t,S,uses);guard(r,()=>{
    if(r.kind==='def'){r.v=U.get(r.name);if(isO(r.v)||!fine(r.v))bad(isO(r.v)?`Say what you want of ${r.v.name}, like ${r.v.name}.pos.`:NOVAL)}
    else if(r.kind==='say'){if(r.e.r){r.l=run(r.e.l,U);r.q=run(r.e.q,U);if(!fine(r.l)||!fine(r.q))bad(NOVAL)}r.ok=run(r.e.e,U);if(!isB(r.ok))bad('Compare two things, or ask something like touch(a, b).')}
    else if(r.kind==='set'){r.v=r.prop==='turn'?U.turn(r.name)[2]*Math.PI/180:U.prop(r.name,r.prop);if(!fine(r.v))bad(NOVAL);if(r.prop==='vel'||r.prop==='acc')r.time=true}
    else if(r.kind==='law'){const n=[...R.T.keys()];r.n=n.length;if(r.prop==='vel'||r.prop==='acc')r.time=true;if(n.length>=r.V.length)for(const k of n.slice(0,6)){const v=U.prop(k,r.prop);if(!fine(v))bad(NOVAL)}}
    else if(r.kind==='when'){r.time=true;r.hits=hits?.get(r.id)||0;const W=R.when.filter(w=>w.id===r.id);for(const w of W.slice(0,12)){if(!isB(run(w.c,U.in(w.b))))bad('After “when”, ask something that can be true or not, like touch(a, b) or ball.z < 1.');for(const q of w.L){const v=run(q.e,U.in(w.b));if(q.k)need_(q.k,v);else if(isV(v)!==isV(base[q.n])||!isV(v)&&!isN(v))bad(`${q.n} is ${what(base[q.n])}, and this gives ${what(v)}.`)}}}
    else{// a function is tried on one arrow, to know what it does
      const one=a=>U.fun(r.name)(r.p.map(()=>a));let v,e;for(const a of[[1,2,3],2])try{v=one(a);r.takes=isV(a)?'arrow':'number';break}catch(x){e=e&&!x.need?e:x}if(v===undefined)throw e;r.moves=r.p.length===1&&r.takes==='arrow'&&isV(v)}})}
  return R.out}
function work(a,rules,t=0){const X=a&&a.base?a:{base:a},R=read(X,rules),S=first(R.T);look(R,R.base,t,S);return{out:R.out,R,S,map:mapper(R,R.base,t,S)}}
const mapper=(R,base,t,S)=>n=>v=>{try{const w=env(R,base,t,S).fun(n)([v]);return isV(w)&&fine(w)?w:null}catch{return null}};
/* ---------- time ---------- */
// a world that moves. Each step: what happens, then the speeds, then the places
function world(X,rules){let ground=!!X.floor,R=read(X,rules),S=first(R.T),base={...R.base},t=0,hits=new Map,was=JSON.stringify,last=new Map([...R.T.values()].map(x=>[x.n,x])),lastB={...R.base};
  const W={get t(){return t},get out(){return R.out},get base(){return base},state:S,
    look(){look(R,base,t,S,hits);return R.out},map:n=>mapper(R,base,t,S)(n),
    // how everything looks now
    now(){const U=env(R,base,t,S),o=new Map;for(const n of R.T.keys()){const s=S.get(n),get=(f,d)=>{try{const v=f();return v}catch{return d}};const p=get(()=>U.prop(n,'pos'),s.p),z=get(()=>U.sides(n),s.s),q=get(()=>U.turn(n),s.q),c=get(()=>hexOf(U.prop(n,'colour')),s.c);o.set(n,{p:fine(p)?p:s.p,s:z.every(Number.isFinite)?z:s.s,q:q.every(Number.isFinite)?q:s.q,c,seen:get(()=>U.prop(n,'seen'),s.seen)})}return o},
    step(dt){let U=env(R,base,t,S);const todo=[];for(const w of R.when){let c=false;try{c=run(w.c,U.in(w.b))===true;if(c&&!w.was){const V=w.L.map(q=>{const v=run(q.e,U.in(w.b));if(!fine(v))bad(NOVAL);return[q.k?w.b[q.n]||q.n:q.n,q.k,q.k?need_(q.k,v):v]});todo.push(...V);hits.set(w.id,(hits.get(w.id)||0)+1)}}catch(x){if(!(x instanceof Bad))throw x}w.was=c}
      for(const[n,k,v]of todo){if(!k){base[n]=v;continue}const o=S.get(n);if(!o)continue;if(k==='pos')o.p=[...v];else if(k==='vel')o.v=[...v];else if(k==='colour')o.c=hexOf(v);else if(k==='seen')o.seen=v;else if(k==='turn')o.q=v.map(x=>x*180/Math.PI);else if(k==='size')o.s=mul(v/Math.max(...o.s),o.s);else if(k in SIDE)o.s[SIDE[k]]=v;else if(k!=='acc')o.own[k]=v}
      if(todo.length)U=env(R,base,t,S);const go=[];for(const n of R.T.keys()){try{if(R.T.get(n).fix||R.drive.has(n+'.pos'))continue;const o=S.get(n);let v=o.v;if(R.drive.has(n+'.vel'))v=U.prop(n,'vel');else if(R.force.has(n))v=add(v,mul(dt,U.prop(n,'acc')));if(fine(v)&&len(v)<1e4)go.push([o,v,n])}catch(x){if(!(x instanceof Bad))throw x}}
      // what is solid lets nothing through: the speed towards it is stopped or sent back before they meet
      const hard=[...R.T.values()].filter(x=>x.solid),soft=n=>R.T.get(n).soft;if((hard.length||ground)&&go.length&&host.contact){const L=new Map,body=n=>L.get(n)||(L.set(n,host.solid({f:R.T.get(n).f,p:U.prop(n,'pos'),s:U.sides(n),q:U.turn(n)})),L.get(n)),num=(n,k,d)=>{try{const x=U.prop(n,k);return isN(x)?x:d}catch{return d}},M=new Map(go.map(g=>[g[2],g])),mass=n=>M.has(n)?num(n,'mass',U.sides(n).reduce((a,x)=>a*x,1)):1/0,P=[];for(const[,,a]of go)for(const b of R.T.keys()){if(a===b||soft(a)||soft(b)||!(R.T.get(a).solid||R.T.get(b).solid)||M.has(b)&&b<a)continue;try{const u=M.get(b)?.[1]||[0,0,0],w=len(add(M.get(a)[1],mul(-1,u)))*dt,c=host.contact(body(a),body(b),w+.01);if(c.d<w+.01)P.push([a,b,c])}catch(x){if(!(x instanceof Bad))throw x}}
        // the floor: everything above it stays above it
        if(ground)for(const[,v,a]of go)if(!soft(a))try{const A=body(a),d=A.sup([0,0,-1])[2]-A.r;if(d<len(v)*dt+.01&&d>-R.T.get(a).s[2])P.push([a,'\0floor',{d,n:[0,0,1]}])}catch(x){if(!(x instanceof Bad))throw x}
        for(let k=0;k<4;k++)for(const[a,b,c]of P){const g=M.get(a),h=M.get(b),u=dot(add(g[1],mul(-1,h?h[1]:[0,0,0])),c.n);if(c.d+u*dt>=.004||u>=0)continue;const e=Math.max(num(a,'bounce',0),num(b,'bounce',0)),back=u<-.25?-e*u:Math.max(0,(.004-c.d)/dt*.2),j=back-u,ma=mass(a),mb=mass(b),ka=mb===1/0?1:mb/(ma+mb);g[1]=add(g[1],mul(j*ka,c.n));if(h)h[1]=add(h[1],mul(-j*(1-ka),c.n))}}
      for(const[o,v]of go){o.v=v;if(v[0]||v[1]||v[2])o.p=add(o.p,mul(dt,v))}t+=dt},
    jump(x){t=x},
    zero(){S.clear();first(R.T).forEach((v,k)=>S.set(k,v));base={...R.base};t=0;hits=new Map;for(const w of R.when)w.was=false},
    // new rules or things, without starting over: only what you changed by hand changes
    renew(X,rules){ground=!!X.floor;const old=R;R=read(X,rules);const N=first(R.T);for(const[n,v]of N){const o=S.get(n),b=last.get(n);if(!o||!b){S.set(n,v);continue}const a=R.T.get(n);for(const[k,f]of[['p','p'],['s','s'],['q','q'],['c','c']])if(was(a[k])!==was(b[k]))o[f]=v[f];if((a.seen!==false)!==(b.seen!==false))o.seen=v.seen}for(const n of[...S.keys()])if(!N.has(n))S.delete(n);for(const k in R.base)if(!Object.hasOwn(lastB,k)||was(R.base[k])!==was(lastB[k]))base[k]=R.base[k];for(const k in base)if(!Object.hasOwn(R.base,k))delete base[k];
      for(const w of R.when)w.was=old.when.find(o=>o.id===w.id&&was(o.b)===was(w.b))?.was||false;last=new Map([...R.T.values()].map(x=>[x.n,x]));lastB={...R.base}}};return W}
/* ---------- criteria ---------- */
// one criterion: {ok, l, q, r, w, pct, off} or {err}
function judge(X,rules,s){const R=read(X,rules),S=first(R.T),o={s};try{const e=parse(s,n=>R.funs.has(n));if(!e.r&&!e.yes)bad('A criterion says what should be true. Add = … within 10%, or < or >.');const U=env(R,R.base,0,S);if(e.r){o.l=run(e.l,U);o.q=run(e.q,U);o.r=e.r;if(!fine(o.l)||!fine(o.q))bad(NOVAL);if(e.w){o.w=run(e.w,U);o.pct=e.w.k==='pct'}else if(e.r==='='&&!isB(o.l)&&!isC(o.l)&&!isS(o.l))bad('Two measures are almost never exactly equal. Add how close they must be, like: within 10%.');if((isN(o.l)&&isN(o.q)||isV(o.l)&&isV(o.q))&&sizeOf(o.q)>1e-9)o.off=off(o.l,o.q)/sizeOf(o.q)}o.ok=run(e.e,U)}catch(x){if(!(x instanceof Bad)&&!(x instanceof RangeError))throw x;return{s,err:x instanceof Bad?x.message:'This calls itself without end.'}}return o}
/* ---------- is it always true? ---------- */
// small whole numbers first, so that a case where it breaks is easy to read
function always(a,rules,id,seed=7){let h=seed;const rnd=()=>(h=Math.imul(h^h>>>15,h|1),h^=h+Math.imul(h^h>>>7,h|61),((h^h>>>14)>>>0)/4294967296);const X=a&&a.base?a:{base:a},W=work(X,rules,0),base=W.R.base,r=W.out.find(x=>x.id===id);if(r?.kind!=='say')return null;
  const names=[...r.uses].filter(n=>n!=='t'),moves=r.uses.has('t'),isP=k=>/\.pos$/.test(k);if(!names.length&&!moves)return{ok:r.ok,n:1,fixed:true};let n=0;
  for(let i=0;i<600&&n<400;i++){const b={...base},S=first(W.R.T),whole=i<250,hi=i<80?2:5,num=()=>whole?Math.round((rnd()*2-1)*hi):(rnd()*2-1)*6,at={};for(const k of names){if(isP(k))at[k]=S.get(k.slice(0,-4)).p=[num(),num(),num()];else at[k]=b[k]=isV(base[k])?[num(),num(),num()]:num()}const t=moves?rnd()*12:0;
    const U=env(W.R,b,t,S);let l,q,ok;try{if(r.e.r){l=run(r.e.l,U);q=run(r.e.q,U);if(!fine(l)||!fine(q))continue}ok=run(r.e.e,U)}catch(x){if(!(x instanceof Bad))throw x;continue}
    n++;if(!ok)return{ok:false,n,at,...(moves?{t}:{}),l,q}}
  return n<20?{none:true}:{ok:true,n}}
const num=x=>{const r=Math.round(x*100)/100;return String(Object.is(r,-0)?0:r).replace('-','−')};
const show=x=>isB(x)?(x?'yes':'no'):isC(x)?hexOf(x):isO(x)?x.name:isV(x)?`(${x.map(num).join(', ')})`:isS(x)?['the point 0','a line','a plane','the whole space'][x.span.length]:num(x);
return{work,world,judge,always,obj,host,show,num,kept,bad,dot,cross,len,mul,add,basis,isV,isS,isN,isC,isB,hexOf,isName:s=>/^\p{L}[\p{L}\d_]*['′]*$/u.test(s)&&!kept(s)}})();
if(typeof module==='object')module.exports=Rules;
