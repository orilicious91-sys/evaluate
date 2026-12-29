// Meaning grader. pts: [{ok:[vectors], no:[vectors]}]; units: [{text, whole, v}]
// With a glossary, T holds the terms a text uses: okT and noT for each phrase, T for the key point and for each unit.
const GOT=.6,NEAR=.5;
// Words a key point cannot do without. "clients" counts for "client", "receiving" for "receives", and so do glossary synonyms.
const Must=(()=>{const MAX=2,flat=t=>t.normalize('NFKC').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/œ/g,'oe'),cut=t=>flat(t).match(/[\p{L}\p{N}]+/gu)||[];
  const root=w=>{const r=w.replace(/(?:ations?|ments?|ings?|ers?|ees?|ed|es|e|s|ent|ons|ez|ait|aient|ant|x)$/,'');return r.length>=4?r:w.length>4?w.replace(/s$/,''):w};
  const has=(text,w)=>{const W=cut(w).map(root),T=cut(text).map(root);if(W.length&&T.some((_,i)=>W.every((x,j)=>T[i+j]===x)))return true;const id=Gloss.byName(w);return!!id&&Gloss.find(text).has(id)};
  const small=new Set('a an the of to in on at by for from with without as is are was were be been being it its this that these those there and or but so if then than when while because which who whom whose what how why where do does did done has have had not no nor can could may might must shall should will would you your we our they their them he she his her me us one some any each every all both more most much many less very too also just only other another such own same into out up down over under about between through during before after again un une le la les de du des au aux en et ou mais si que qui quoi dont ce cet cette ces se sa son ses leur leurs il elle ils elles nous vous je tu est sont etre ont avoir avait pas ne plus moins tres par pour sur sous dans avec sans comme car donc quand meme tout toute tous toutes called used'.split(' '));
  // the words of a key point that carry its meaning
  const words=t=>{const seen=new Set;return(t.match(/[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*/gu)||[]).filter(w=>{const k=root(flat(w));return flat(w).length>1&&!small.has(flat(w))&&!seen.has(k)&&seen.add(k)}).slice(0,14)};
  // more than two would ask for a recitation, and no answer would ever pass: then the meaning alone decides
  const of=p=>p.must?.length<=MAX?p.must:[];
  return{has,words,of,MAX}})();
function units(t){const o=[];
  for(const s of t.replace(/([.!?;])\s+/g,'$1\n').split(/\n+/).map(s=>s.trim()).filter(s=>s.length>1)){
    const c=s.split(/\s*(?:,(?!\d)|:|\(|\)|(?<![\p{L}])(?:and|but|because|so|while|whereas|then|et|mais|car|donc|parce que|alors que|puis)(?![\p{L}]))\s*/iu).map(x=>x.replace(/[.!?;]+$/,'')).filter(x=>x.length>3&&(x.split(/\s+/).length>2||/[=²]/.test(x)));
    const g=o.length;if(c.length>1)c.forEach(x=>o.push({text:x,g,line:s}));o.push({text:s,g,line:s,whole:c.length>1})}
  return o.slice(0,60)}
function score(U,pts,cos){
  // words that must not be mixed up cap the closeness, however alike the sentences look
  const mx=(u,L,LT,P)=>L.reduce((m,y,i)=>{const s=cos(u.v,y);return Math.max(m,s>.3&&u.T&&(LT&&Gloss.clash(u.T,LT[i])||P&&Gloss.clash(u.T,P))?.3:s)},-1);
  // without the word it needs, a sentence can never earn the point
  const lacks=(u,p)=>Must.of(p).filter(w=>!Must.has(u.line||u.text,w));
  // context and additional information (x) never take a point away; only a sentence that repeats one of these lines almost word for word is not taken for the key point
  for(const u of U){u.raw=pts.map(p=>mx(u,p.ok,p.okT,p.T));u.s=u.raw.map((s,i)=>lacks(u,pts[i]).length?Math.min(s,.3):s);u.t=pts.map(p=>mx(u,p.no,p.noT));u.x=pts.map(p=>(p.x||[]).map(y=>cos(u.v,y)));const twin=Math.max(-1,...u.x.flat());if(twin>=.93)u.s=u.s.map((s,i)=>u.raw[i]<twin-.1?Math.min(s,.4):s);u.top=Math.max(...u.s);u.trap=Math.max(...u.t);
    u.net=u.s.map((s,i)=>s-Math.max(0,u.t[i]-s+.02)*4);u.bad=u.trap>=.6&&u.trap>u.top-.02}
  return pts.map((p,i)=>{let b={s:0,text:''},w=null;
    for(const u of U){let s=u.net[i];
      if(!u.whole){if(u.bad)s=Math.min(s,.4);if(u.s[i]<u.top-.07)s=Math.min(s,s-(u.top-.07-u.s[i])*2-.02)}
      else{const k=U.filter(x=>x.g===u.g&&!x.whole);const m=Math.max(...k.map(x=>x.bad?0:x.net[i]-(x.s[i]<x.top-.07?.15:0)));if(m<.46)s=Math.min(s,.45);else s-=.04}
      if(s>b.s)b={s,text:u.text};
      if(!u.whole&&u.bad&&u.t[i]===u.trap&&(!w||u.trap>w.s))w={s:u.trap,text:u.text}}
    const v=b.s>=GOT?1:b.s>=NEAR?.5:0;let mix=null; // which two words were mixed up, to say so
    if(v<1&&p.T)for(const u of U){const c=!u.whole&&u.T&&Gloss.clash(u.T,p.T);if(c&&mx({v:u.v},p.ok)>=GOT){mix=[...c,u.text];break}}
    let need=null;if(v<1&&!mix&&Must.of(p).length)for(const u of U){const L=lacks(u,p);if(L.length&&u.raw[i]>=GOT){need=[L[0],u.text];break}}
    return{s:b.s,text:b.text,v,warn:w&&w.text,mix,need}})}
// what an answer says beyond the key points: sentences far from all of them, mistakes left out. Call it after score().
function extras(U,R){const n=t=>t.split(/\s+/).length,out=[],G=new Map;for(const u of U)G.has(u.g)?G.get(u.g).push(u):G.set(u.g,[u]);
  const free=u=>Math.max(...u.raw)<NEAR&&!u.bad&&!u.x.flat().some(c=>c>=GOT)&&!R.some(r=>r.mix?.[2]===u.text||r.need?.[1]===u.text)&&!/^(?:i (?:do not|don.?t) know|je ne sais pas|no idea)/i.test(u.text);
  for(const L of G.values()){const all=L.at(-1),part=L.filter(u=>!u.whole),X=part.filter(free);if(!X.length)continue;
    if(part.length===1||X.length===part.length&&free(all)){if(n(all.text)>2)out.push(all.text)}else{let end=0;for(const u of X){const s=u.line,i=s.indexOf(u.text,end);if(i<0||n(u.text)<4)continue; // up to the next clause that does say a key point
      const stop=Math.min(s.length,...part.filter(x=>!X.includes(x)).map(x=>s.indexOf(x.text,i+u.text.length)).filter(j=>j>0));if(i<end)continue;end=stop;out.push(s.slice(i,stop).replace(/[\s,:;(]*(?:and|but|because|so|while|whereas|then|et|mais|car|donc|parce que|alors que|puis)?[\s,:;()]*$/i,''))}}}
  return[...new Set(out.map(t=>t.replace(/[.!?;\s]+$/,'')).map(t=>t[0].toUpperCase()+t.slice(1)))].slice(0,8)}
// context and additional information of a key point: never needed for the mark, noticed when said
const asideOf=p=>[...(p.ctx||[]),...(p.add||[])];
// which of these lines the answer says: clearly closer to one than to any key point, or as close and with a word only that line has. Call it after score().
function asideSaid(U,q){return q.pts.flatMap((p,i)=>asideOf(p).filter((t,j)=>{const own=Must.words(t).filter(w=>!Must.has(q.q,w)&&!q.pts.some(x=>Must.has(x.k,w)));
  return U.some(u=>{const c=u.x[i]?.[j]??-1,m=Math.max(...u.raw);return c>=GOT&&!u.bad&&(c>=m+.1||c>=m-.1&&own.some(w=>Must.has(u.text,w)))})}))}
