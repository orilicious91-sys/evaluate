// Reads a document on this device and finds the definitions in it. The file is never sent anywhere.
// A document becomes blocks: {t: text, lead: bold or italic words that open it, head: a title, cells: a table row, tbl: which table, p: page}
const Doc=(()=>{
const MAX=80e6,xml=s=>new DOMParser().parseFromString(s,'application/xml'),els=(n,t)=>[...n.getElementsByTagName(t)],tidy=s=>s.replace(/[\u00ad\u200b\u2060\ufeff]/g,'').replace(/[\s\u00a0\u202f]+/g,' ').trim();
const text=b=>{const t=new TextDecoder('utf-8').decode(b);return t.includes('\ufffd')?new TextDecoder('windows-1252').decode(b):t};

/* ---- Word, PowerPoint and Excel files are zipped XML ---- */
function unzip(buf){const v=new DataView(buf),u=new Uint8Array(buf),F=new Map;let e=u.length-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw'This file seems damaged.';
  let p=v.getUint32(e+16,true);for(let n=v.getUint16(e+10,true);n>0&&v.getUint32(p,true)===0x02014b50;n--){const l=v.getUint16(p+28,true);F.set(new TextDecoder().decode(u.subarray(p+46,p+46+l)),{m:v.getUint16(p+10,true),c:v.getUint32(p+20,true),s:v.getUint32(p+24,true),o:v.getUint32(p+42,true)});p+=46+l+v.getUint16(p+30,true)+v.getUint16(p+32,true)}
  return{names:[...F.keys()],async get(n){const f=F.get(n);if(!f)return'';if(f.s>MAX)throw'This document is too big to read here.';const a=f.o+30+v.getUint16(f.o+26,true)+v.getUint16(f.o+28,true),d=u.subarray(a,a+f.c);
    return f.m?new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text():new TextDecoder().decode(d)}}}
const num=n=>+(/(\d+)\.xml$/.exec(n)||[0,0])[1];
// runs: [{t, b}], b when bold or italic; what opens the paragraph in another style is probably the word being defined
function para(R,more={}){R=R.filter(r=>r.t);let lead='',i=0;while(i<R.length&&(R[i].b||!R[i].t.trim()))lead+=R[i++].t;const t=tidy(R.map(r=>r.t).join(''));return t?{t,lead:i<R.length?tidy(lead):'',all:i>=R.length&&!!lead.trim(),em:R.filter(r=>r.b).map(r=>tidy(r.t)).filter(Boolean).slice(0,12),...more}:null}
async function docx(z){const d=xml(await z.get('word/document.xml')),out=[];let tbl=0;const on=n=>{const x=n&&n.getAttribute('w:val');return!!n&&x!=='0'&&x!=='false'&&x!=='none'};
  const P=n=>{const st=els(n,'w:pStyle')[0]?.getAttribute('w:val')||'';return para(els(n,'w:r').map(r=>{const pr=els(r,'w:rPr')[0];return{b:!!pr&&(on(els(pr,'w:b')[0])||on(els(pr,'w:i')[0])||/strong|emphasis|accent/i.test(els(pr,'w:rStyle')[0]?.getAttribute('w:val')||'')),t:[...r.childNodes].map(c=>c.nodeName==='w:t'?c.textContent:/^w:(tab|br|cr)$/.test(c.nodeName)?' ':'').join('')}}),{head:/^(heading|titre|title|subtitle)/i.test(st)})};
  const walk=n=>{for(const c of n.childNodes){if(c.nodeName==='w:p'){const b=P(c);if(b)out.push(b)}else if(c.nodeName==='w:tbl'){tbl++;for(const r of els(c,'w:tr')){const cells=els(r,'w:tc').map(x=>tidy(els(x,'w:p').map(p=>P(p)?.t||'').join(' ')));out.push({t:cells.join(' '),cells,tbl})}}else if(/^w:(sdt|sdtContent|ins|customXml)$/.test(c.nodeName))walk(c)}};
  const body=els(d,'w:body')[0];if(body)walk(body);return out}
async function pptx(z){const out=[];let tbl=0;const S=z.names.filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a,b)=>num(a)-num(b));
  for(const[i,n]of S.entries()){const d=xml(await z.get(n));const P=p=>para([...p.childNodes].map(r=>r.nodeName==='a:r'?{t:els(r,'a:t')[0]?.textContent||'',b:['b','i'].some(k=>els(r,'a:rPr')[0]?.getAttribute(k)==='1')}:r.nodeName==='a:br'?{t:' '}:{t:''}),{p:i+1});
    for(const s of els(d,'p:sp')){const title=/title/i.test(els(s,'p:ph')[0]?.getAttribute('type')||'');for(const p of els(s,'a:p')){const b=P(p);if(b)out.push({...b,head:title})}}
    for(const t of els(d,'a:tbl')){tbl++;for(const r of els(t,'a:tr')){const cells=els(r,'a:tc').map(c=>tidy(els(c,'a:p').map(p=>P(p)?.t||'').join(' ')));out.push({t:cells.join(' '),cells,tbl,p:i+1})}}}
  return out}
async function xlsx(z){const sh=els(xml(await z.get('xl/sharedStrings.xml')||'<a/>'),'si').map(s=>tidy(els(s,'t').map(t=>t.textContent).join(''))),out=[];
  for(const[i,n]of z.names.filter(n=>/^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort((a,b)=>num(a)-num(b)).entries())for(const r of els(xml(await z.get(n)),'row')){const cells=els(r,'c').map(c=>{const v=els(c,'v')[0]?.textContent||els(c,'t').map(t=>t.textContent).join('');return c.getAttribute('t')==='s'?sh[+v]||'':tidy(v)}).filter(Boolean);if(cells.length)out.push({t:cells.join(' '),cells,tbl:i+1})}
  return out}

/* ---- web pages and plain text ---- */
function html(s){const d=new DOMParser().parseFromString(s,'text/html'),out=[];let tbl=0;d.querySelectorAll('script,style,nav,header,footer,noscript,template').forEach(e=>e.remove());
  const runs=(n,b=false)=>[...n.childNodes].flatMap(c=>c.nodeType===3?[{t:c.textContent.replace(/\s+/g,' '),b}]:c.nodeType===1&&!/^(UL|OL|TABLE|DL)$/.test(c.tagName)?runs(c,b||/^(B|STRONG|I|EM|DFN)$/.test(c.tagName)):[]);
  const seen=new Map;for(const e of(d.body||d).querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,dt,tr,blockquote')){
    if(e.tagName==='TR'){const T=e.closest('table');if(!seen.has(T))seen.set(T,++tbl);const cells=[...e.children].map(c=>tidy(c.textContent));out.push({t:cells.join(' '),cells,tbl:seen.get(T)});continue}
    if(e.closest('td,th')||/^(LI|BLOCKQUOTE)$/.test(e.tagName)&&e.querySelector('p'))continue;
    if(e.tagName==='DT'){let n=e.nextElementSibling;while(n&&n.tagName==='DT')n=n.nextElementSibling;const cells=[tidy(e.textContent),n?.tagName==='DD'?tidy(n.textContent):''];if(cells[1])out.push({t:cells.join(' '),cells,tbl:'dl',sure:true});continue}
    const b=para(runs(e),{head:/^H\d$/.test(e.tagName)});if(b)out.push(b)}
  return out}
const mdRuns=t=>{const R=[];let last=0;for(const m of t.matchAll(/(\*\*|__)(?=\S)(.+?)(?<=\S)\1|(?<![\w*])[*_](?=\S)([^*_]+?)(?<=\S)[*_](?![\w*])/g)){R.push({t:t.slice(last,m.index)},{t:m[2]||m[3],b:true});last=m.index+m[0].length}R.push({t:t.slice(last)});return R.map(r=>({...r,t:r.t.replace(/!?\[([^\]]*)\]\([^)]*\)/g,'$1').replace(/`/g,'')}))};
function plain(s){const out=[];let tbl=0,buf=[],was=false;const flush=()=>{if(buf.length){const b=para(mdRuns(buf.join(' ')));if(b)out.push(b);buf=[]}};
  for(const l of s.replace(/\r\n?/g,'\n').split('\n')){const t=l.trim();
    if(/^\|.*\|$/.test(t)){flush();if(!was)tbl++;was=true;if(!/^\|[\s:|-]+\|$/.test(t)){const cells=t.slice(1,-1).split('|').map(c=>tidy(mdRuns(c).map(r=>r.t).join('')));out.push({t:cells.join(' '),cells,tbl})}continue}was=false;
    if(!t){flush();continue}const h=/^(#{1,6}|=+)\s+(.+)$/.exec(t);if(h){flush();out.push({t:tidy(h[2].replace(/[#=]+$/,'')),lead:'',head:true});continue}
    if(t.split('\t').filter(x=>x.trim()).length===2){flush();out.push({t:tidy(t),cells:t.split('\t').filter(x=>x.trim()).map(tidy),tbl:'tab'});continue}
    // a new item, or a line that is a definition by itself
    if(buf.length&&(/^(?:[-•*◦]|\d+[.)])\s/.test(t)||/^[^.!?:]{2,45}\s?(?::|\s[–—-])\s\S/.test(t)&&/[.!?:]$/.test(buf.at(-1))))flush();buf.push(t)}
  flush();return out}
function csv(s){const sep=[';','\t',','].map(c=>[s.split('\n',5).join('').split(c).length,c]).sort((a,b)=>b[0]-a[0])[0][1],out=[];let row=[],f='',q=false;const end=()=>{row.push(tidy(f));f='';row=row.filter(Boolean);if(row.length)out.push({t:row.join(' '),cells:row,tbl:1});row=[]};
  for(let i=0;i<s.length;i++){const c=s[i];if(q){if(c==='"'){if(s[i+1]==='"'){f+='"';i++}else q=false}else f+=c}else if(c==='"'&&!f)q=true;else if(c===sep){row.push(tidy(f));f=''}else if(c==='\n')end();else if(c!=='\r')f+=c}end();return out}

/* ---- PDF: letters placed on a page, put back into lines, then paragraphs ---- */
async function pdf(buf,tell){const L=await import('./pdf.js');L.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.js',document.baseURI).href;let d;
  try{d=await L.getDocument({data:buf,isEvalSupported:false,disableFontFace:true,useSystemFonts:false,verbosity:0}).promise}catch(e){throw e?.name==='PasswordException'?'This PDF is locked with a password.':'This PDF could not be read.'}
  const pages=[],fonts=new Map,n=Math.min(d.numPages,600);
  for(let i=1;i<=n;i++){tell(`Reading page ${i} of ${d.numPages}.`);const pg=await d.getPage(i),c=await pg.getTextContent(),lines=[];let cur=null;
    for(const it of c.items){if(it.str===undefined)continue;const h=Math.hypot(it.transform[2],it.transform[3])||it.height||10,x=it.transform[4],y=it.transform[5];if(!it.str.trim()){if(cur&&it.str)cur.sp=true;if(it.hasEOL&&cur)cur.eol=true;continue}
      const gap=cur?x-cur.end:0;
      if(cur&&Math.abs(y-cur.y)<h*.45&&gap>-h*1.5&&!(cur.eol&&gap<0)){if(gap>h*1.9&&cur.runs.length)cur.tab??=cur.runs.length,cur.tx??=x;cur.runs.push({t:(cur.sp||gap>h*.16?' ':'')+it.str,f:it.fontName});cur.h=Math.max(cur.h,h)}
      else{cur={x,y,h,runs:[{t:it.str,f:it.fontName}]};lines.push(cur)}
      cur.end=x+it.width;cur.sp=false;cur.eol=it.hasEOL;fonts.set(it.fontName,(fonts.get(it.fontName)||0)+it.str.length)}
    pages.push(lines);pg.cleanup()}
  // the number printed on a page is often not its place in the file: labels of the PDF, or else the numbers at the edges when they agree
  let labels=await d.getPageLabels().catch(()=>null);if(!labels){const off=new Map;let seen=0;for(const[i,P]of pages.entries())for(const l of new Set([...P.slice(0,2),...P.slice(-2)])){const m=/^\s*(?:page\s*)?[-–]?\s*(\d{1,4})\s*[-–]?\s*(?:(?:\/|of|sur)\s*\d{1,4})?\s*$/i.exec(l.runs.map(r=>r.t).join(''));if(m){seen++;const k=+m[1]-i-1;off.set(k,(off.get(k)||0)+1);break}}
    const[k,c]=[...off].sort((a,b)=>b[1]-a[1])[0]||[0,0];if(k&&c>=3&&c>=seen*.7)labels=pages.map((_,i)=>i+1+k>0?String(i+1+k):'')}
  if(labels&&labels.every((l,i)=>!l||l===String(i+1)))labels=null;
  d.destroy?.();
  const body=[...fonts].sort((a,b)=>b[1]-a[1])[0]?.[0],S=l=>l.runs.map(r=>r.t).join('');
  const sizes=new Map;for(const P of pages)for(const l of P)sizes.set(Math.round(l.h*2)/2,(sizes.get(Math.round(l.h*2)/2)||0)+S(l).length);const base=[...sizes].sort((a,b)=>b[1]-a[1])[0]?.[0]||10;
  // running titles and page numbers come back on many pages
  const edge=new Map,sig=l=>tidy(S(l)).replace(/\d+/g,'#');for(const P of pages)for(const l of new Set([...P.slice(0,2),...P.slice(-2)].map(sig)))edge.set(l,(edge.get(l)||0)+1);
  const out=[];let tbl=0;
  for(const[pi,P]of pages.entries()){let b=null,prev=null;const top=out.length;const close=()=>{if(b){if(b.cells)out.push({t:b.cells.join(' '),cells:b.cells.map(tidy),tbl:b.tbl,p:pi+1});else{const x=para(b.runs.map(r=>({t:r.t,b:r.f!==body})),{p:pi+1,head:b.h>base*1.12&&b.n<4});if(x)out.push(x)}}b=null};
    P.forEach((l,li)=>{const s=S(l);if((li<2||li>=P.length-2)&&((edge.get(sig(l))||0)>=Math.max(3,pages.length*.3)||/^\s*[-–]?\s*\d{1,4}\s*[-–]?\s*$/.test(s)))return;
      const dy=prev?prev.y-l.y:0,near=prev&&dy>0&&dy<Math.max(l.h,prev.h)*1.75,size=prev&&Math.abs(l.h-prev.h)<l.h*.12;
      if(l.tab){const c=[l.runs.slice(0,l.tab),l.runs.slice(l.tab)].map(r=>r.map(x=>x.t).join(''));if(!(b?.cells))tbl++;close();b={cells:c,tx:l.tx,x:l.x,tbl};prev=l;return}
      if(b?.cells&&near&&Math.abs(l.x-b.tx)<l.h*1.2){b.cells[1]+=' '+s;prev=l;return}
      const f=l.runs[0].f,item=/^\s*(?:[•◦▪●–—-]|\d{1,2}[.)])\s/.test(s)||/^\s*[•◦▪●]/.test(s),short=prev&&b&&!b.cells&&prev.end<b.right-l.h*3&&/[.!?:;”"»)]\s*$/.test(b.last);
      const styled=f!==body&&b&&!b.cells&&/[.!?:;]\s*$/.test(b.last)&&l.runs.some(r=>r.f===body);
      const bare=x=>x.runs.every(r=>r.f!==body||!r.t.trim()),under=prev&&b&&!b.cells&&bare(prev)&&!bare(l)&&l.runs[0].f===body;
      if(!b||b.cells||!near||!size||item||short||styled||under||l.x>b.left+l.h*.9&&/[.!?:]\s*$/.test(b.last)){close();b={runs:[],h:l.h,left:l.x,right:l.end,n:0,last:''}}
      else{const z=b.runs.at(-1);if(/[\p{Ll}]-$/u.test(z.t)&&/^\p{Ll}/u.test(s))z.t=z.t.slice(0,-1);else z.t+=' '}
      b.runs.push(...l.runs.map(r=>({...r})));b.n++;b.last=s;b.left=Math.min(b.left,l.x);b.right=Math.max(b.right,l.end);prev=l});
    close();
    // a paragraph that goes on over the page
    if(top&&out[top]){const a=out[top-1],z=out[top];if(!a.cells&&!z.cells&&!a.head&&!z.head&&!/[.!?:;]$/.test(a.t)&&/^\p{Ll}/u.test(z.t)){const cutAt=/\p{Ll}-$/u.test(a.t);(a.brk||=[]).push({at:a.t.length-(cutAt?1:-1),p:z.p});a.t=cutAt?a.t.slice(0,-1)+z.t:a.t+' '+z.t;out.splice(top,1)}}}
  return Object.assign(out,{pages:d.numPages,cut:d.numPages>n,labels})}
// where a sentence of a paragraph starts: a paragraph can go on over several pages
const pageAt=(b,s)=>{if(!b.brk)return b.p;const i=b.t.indexOf(s.slice(0,40));let p=b.p;if(i>=0)for(const k of b.brk)if(i>=k.at)p=k.p;return p};

const KINDS='.pdf,.docx,.pptx,.xlsx,.txt,.md,.csv,.tsv,.html,.htm';
async function read(file,tell=()=>{}){if(file.size>MAX)throw'This document is too big to read here.';const x=(/\.([a-z0-9]+)$/i.exec(file.name)||[])[1]?.toLowerCase(),buf=await file.arrayBuffer();let B;
  if(x==='pdf'||new TextDecoder().decode(buf.slice(0,5))==='%PDF-')B=await pdf(buf,tell);
  else if(x==='docx')B=await docx(unzip(buf));else if(x==='pptx')B=await pptx(unzip(buf));else if(x==='xlsx')B=await xlsx(unzip(buf));
  else if(x==='html'||x==='htm')B=html(text(buf));else if(x==='csv'||x==='tsv')B=csv(text(buf));else if(['txt','md','text','markdown'].includes(x))B=plain(text(buf));
  else throw/^(doc|ppt|xls|odt|rtf|pages)$/.test(x)?`Files in .${x} cannot be read here. Save it as a PDF or a .docx, then try again.`:/^(png|jpe?g|heic|webp|gif)$/.test(x)?'Pictures cannot be read here. Use a PDF or a Word file with real text.':'This kind of file cannot be read here.';
  if(B.reduce((n,b)=>n+b.t.length,0)<40)throw x==='pdf'?'No text found. This PDF is probably made of scanned pictures.':'No text found in this document.';
  return B}

/* ---- finding definitions ---- */
const flat=t=>t.normalize('NFKC').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[’]/g,"'").replace(/œ/g,'oe');
const NOT=new Set(`it this that these those there he she they we you i one which who what where when why how here such example examples note notes nb remark remarks warning tip hint figure figures fig table chapter section theorem lemma proof exercise exercises question questions answer solution problem definition definitions introduction conclusion summary source sources reference see step part page aim goal purpose idea reason result difference price advantage disadvantage point subject objective key rule author date title name keywords everything everyone nothing something people most many some all both another other today ce cela ca ceci cette ces cet il elle ils elles on nous vous je tu exemple exemples remarque remarques attention tableau chapitre theoreme lemme preuve demonstration exercice exercices reponse probleme resume propriete proposition corollaire objectif but idee raison resultat avantage inconvenient prix titre auteur mots chacun chaque tout tous rien si quand lorsque in on at for if because however therefore thus so then first second finally also en dans pour avec sur par donc ainsi puis enfin mais or et and but not its our your my their his her each every only like usually generally often sometimes now always never pay using main best worst first last next previous following important potential new old good bad general categories copyright commit permission permissions keyword contents version son sa ses notre votre leur leurs seul seule principal principale dernier premier premiere souvent parfois`.split(/\s+/));
const VERB=/(?<![\p{L}'])(?:is|are|was|were|has|have|had|can|will|would|should|must|does|do|did|that|which|who|est|sont|etait|ont|peut|doit|qui|que|dont|you|we|they|it|nous|vous|il|elle|on)(?![\p{L}'])/u;
const strip=t=>tidy(t).replace(/^[•◦▪●*·"“«'‘(\s–—-]+|["”»'’)\s:;,.–—-]+$/g,'').replace(/^\d+(?:\.\d+)*[.)]?\s+/,'').replace(/^(?:(?:an?|the|une?|le|la|les|des|du)\s+|l['’])/i,'').trim();
const okTerm=t=>{const f=flat(t),w=f.split(/\s+/);if(/--|\/\/|[#$%&*_~^\\,()@+]|\b[0-9a-f]{7,}\b|\d{3}/.test(t)||/(?<!\p{L})(?:above|below|also|this|these|now|here|generally|usually|just|ci-dessus|cette|aussi)(?!\p{L})/u.test(f)||/^\p{Ll}*(?:ly|ment)\s/u.test(f)&&!/^(?:family|assembly|element|segment|moment|fragment|document|argument|supply)/.test(f))return false;return t.length>1&&t.length<=60&&w.length<=6&&/\p{L}/u.test(t)&&!/[.;!?:=<>{}\[\]|]/.test(t)&&!NOT.has(w[0])&&!NOT.has(f)&&!VERB.test(f)};
const cap=(s,n)=>s.length<=n?s:s.slice(0,n).replace(/\s+\S*$/,'')+'…',Up=s=>s&&s[0].toUpperCase()+s.slice(1);
function sentences(t){const o=[],re=/[.!?](?=["”»)]?\s+["“«(]?[\p{Lu}\d])/gu;let a=0,m;while(m=re.exec(t))if(!/(?:^|[\s(])(?:e\.g|i\.e|ca?|cf|vs|st|dr|mr|mrs|fig|no|p\. ex|ex|\p{L})\.$/iu.test(t.slice(a,m.index+1))){o.push(t.slice(a,m.index+1).trim());a=m.index+1}o.push(t.slice(a).trim());return o.filter(Boolean)}
const words=t=>t.split(/\s+/).length;
const prose=d=>{const W=d.split(/\s+/),n=W.filter(w=>/^[("“«'‘]?(?:[ldnsjmcLDNSJMC]['’])?\p{L}[\p{L}'’-]*[)"”»,.;:!?]*$/u.test(w)).length;return n>1&&n/W.length>.7&&!/\/\/|[{}\\<>]|\w\(\w*\)|==|\$ /.test(d)};
const ART1=/^(?:an?|the|any|one|une?|les?|la|l['’]|tout|toute)(?:\s|(?<=['’]))/i,SUPER=/^(?:the|le|la|les)\s(?:\p{L}+est|most|least|plus|moins|only|seule?)\s/iu;
const clean=d=>{const s=sentences(tidy(d).replace(/^[:–—=-]\s*/,''))[0]||'';return Up(cap(s.replace(/[\s,;:]+$/,''),300)).replace(/([^.!?…])$/,'$1.')};
const ART="(?:((?:an?|the|une?|le|la|les)(?=\\s)|l['’])\\s?)?",T="([\\p{L}\\p{N}][^,;:.!?()]{0,58}?)",EN='(?:an?|the|any|one|every|some(?:thing)?|what|when|those|defined as|simply|basically|essentially)(?![\\p{L}])',FR="(?:l['’]|(?:une?|le|la|les|des|du|tout|toute|toutes|tous|ce|celui|celle|deux|trois|quand|lorsque|simplement)(?![\\p{L}]))";
const RE={
  is:new RegExp(`^(?:(?:In|En|Dans|For|Pour)\\s[^,]{2,45},\\s)?${ART}${T}(?:\\s\\(([^)]{2,70})\\))?(?:,\\s[^,]{2,60},)?\\s(is|are|est|sont)\\s((?:${EN}|${FR}).+)$`,'iu'),
  any:new RegExp(`^(?:(?:In|En|Dans|For|Pour|On|Sur)\\s[^,]{2,45},\\s)?${ART}${T}(?:\\s\\(([^)]{2,70})\\))?\\s(is|are|est|sont)\\s(.+)$`,'iu'),
  means:new RegExp(`^(?:(?:In|En|Dans|For|Pour)\\s[^,]{2,45},\\s)?${ART}${T}(?:\\s\\(([^)]{2,70})\\))?\\s(refers? to|represents?|means?|denotes?|is defined as|are defined as|désigne(?:nt)?|signifie(?:nt)?|correspond(?:ent)? à|(?:est|sont) définie?s? comme|se définit comme|consiste à|représente(?:nt)?|fait référence à)\\s(.+)$`,'iu'),
  called:new RegExp(`^(.{12,260}?),?\\s(?:is|are|est|sont)\\s(?:also |often |commonly |then |usually |alors |aussi |souvent )?(?:called|known as|referred to as|termed|named|appelée?s?|nommée?s?|dite?s?)\\s(?:(?:an?|the|its|une?|le|la|les)\\s|l['’])?${T}[.!]?$`,'iu'),
  sapp:new RegExp(`^(.{8,260}?)\\ss['’]appell(?:e|ent)\\s(?:(?:une?|le|la|les)\\s|l['’])?${T}[.!]?$`,'iu'),
  on:new RegExp(`^On (?:appelle|nomme)\\s(?:(?:une?|le|la|les)\\s|l['’])?${T}\\s(?:(?:tout|toute|tous|toutes|une?|le|la|les|des|ce|celui|celle|cette|cet)\\s|l['’])(?=.)`,'iu'),
  we:new RegExp(`^(?:We|People|Engineers|They) call (.{8,260}) (?:an?|the) ${T}[.!]?$`,'iu')};
const POOR=/^(?:an?|the|une?|le|la)\s(?:(?:very|really|most|more|tr[eè]s|plus)\s)?(?:good|bad|great|important|useful|powerful|problem|example|idea|reason|key|best|matter|lot|well|bon|bonne|mauvaise?|important|utile|probl[eè]me|bon exemple|exemple|id[eé]e|raison|meilleure?|suivante?s?|outil (?:utile|puissant|important)|following|same|m[eê]me)(?![\p{L}])/iu;
// one sentence: {n: word, d: meaning, a: other name, sure}
function fromSentence(s,lead,first,em=[]){let m;s=s.replace(/^((?:(?:In|En|Dans|On|Sur)\s[^,]{2,45},\s)?)(?:The (?:term|word|concept of|notion of)|Le (?:terme|mot|concept de)|La notion de)\s/iu,'$1');const same=x=>em.some(e=>flat(strip(e))===flat(strip(x))),led=x=>lead&&flat(strip(lead)).startsWith(flat(strip(x)))||same(x);
  // a word in bold, then "is": any meaning is taken
  if(em.length&&(m=RE.any.exec(s))&&same(m[2])&&words(m[5])>2&&!POOR.test(m[5])&&!RE.called.test(s))return{n:m[2],a:m[3],d:m[5],sure:true};
  if(m=RE.on.exec(s)){const n=m[1],d=s.slice(s.indexOf(n)+n.length).trim();return{n,d,sure:true}}
  if((m=RE.called.exec(s))||(m=RE.sapp.exec(s))||(m=RE.we.exec(s)))return/^(?:such|this|that|it|they|these|ce|cela|il|elle|cette|ces)(?![\p{L}])/iu.test(m[1])?null:{n:m[2],d:m[1],sure:words(m[1])>4};
  if(m=RE.means.exec(s))return/^(?:that|qu['’e]|to|how)(?![\p{L}])/iu.test(m[5])?null:{n:m[2],a:m[3],d:m[5],sure:words(m[5])>2};
  if(m=RE.is.exec(s)){if(POOR.test(m[5])||SUPER.test(m[5]))return null;const art=(m[1]||'').toLowerCase(),the=/\s(?:the|le|la|les|our|your|notre)\s/i.test(m[2]);return{n:m[2],a:m[3],d:m[5],sure:!the&&words(m[5])>3&&(led(m[2])||!!m[3]||/^(?:an?|une?)$/.test(art)||first&&(!art||/^l|^le$|^la$/.test(art)))}}
  return null}
function defs(B){const out=[],put=(x,b,s)=>{if(!x)return;let n=strip(x.n),a=x.a&&tidy(x.a);if(!a){const m=/^(.+?)\s*\(([^)]{2,60})\)$/.exec(n);if(m)n=strip(m[1]),a=m[2]}if(!a){const m=/^(.{2,40}?)\s(?:or|ou)\s(.{2,40})$/i.exec(n);if(m&&okTerm(strip(m[1]))&&okTerm(strip(m[2])))n=strip(m[1]),a=m[2]}const d=clean(x.d);if(!okTerm(n)||words(d)<2||flat(d)===flat(n)||!prose(d))return;
    out.push({name:Up(n),def:d,syn:a&&okTerm(strip(a))&&words(a)<7?[strip(a)]:[],s:cap(tidy(s),420),p:pageAt(b,s),sure:!!x.sure&&words(d)>2,...(x.head?{head:1}:{})})};
  // how often the document writes "word: meaning", or a word in bold and its meaning
  const col=/^(?:[•◦▪●*·–—-]\s*|\d+[.)]\s+)?([^:–—=]{2,60}?)\s*(?::|\s[–—-]|\s=)\s+(\S.+)$/s,pair=b=>{const m=!b.cells&&!b.head&&col.exec(b.t);return m&&okTerm(strip(m[1]))&&words(m[2])>2?m:null},bold=b=>b.lead&&!b.head&&!b.cells&&okTerm(strip(b.lead))&&b.t.startsWith(b.lead)&&/^\s*[\p{L}(]/u.test(b.t.slice(b.lead.length))?b.t.slice(b.lead.length).trim():null;
  const dot=b=>/[.:!?]$/.test(b.lead),BL=B.filter(b=>bold(b)&&/^\p{Lu}/u.test(bold(b))),share=L=>L.length?L.filter(b=>ART1.test(bold(b))).length/L.length:0,free=BL.filter(b=>!dot(b)),run=free.length>4&&share(free)>=.3,dots=share(BL.filter(dot))>=.6;
  const sep=b=>/\s[–—-]\s/.test(b.t.slice(0,70))?'-':':',near=i=>[B[i-1],B[i+1]].some(o=>o&&pair(o)&&sep(o)===sep(B[i])&&words(strip(pair(o)[1]))<4&&prose(pair(o)[2])),rows=new Map;for(const b of B)if(b.cells){rows.has(b.tbl)?rows.get(b.tbl).push(b):rows.set(b.tbl,[b])}
  const share2=L=>L.filter(b=>prose(b.cells[1]||'')).length/L.length>.7;
  for(const L of rows.values()){const h=L.length>1&&/^(?:terms?|words?|mots?|termes?|names?|noms?|notions?|concepts?|vocab\w*|expression)$/i.test(flat(L[0].cells[0]||'')),good=b=>b.cells.length>1&&okTerm(strip(b.cells[0]))&&words(b.cells[1])>2;if(!h&&!L[0].sure&&L.filter(good).length<Math.max(2,L.length*.6))continue;for(const b of h?L.slice(1):L)if(b.cells.length>1)put({n:b.cells[0],d:b.cells[1],sure:h||L[0].sure||good(b)&&L.length>2&&share2(L)},b,b.cells.slice(0,2).join(': '))}
  // a word alone on its line, its meaning in the next paragraph
  const solo=B.map((b,i)=>[b,B[i+1]]).filter(([b,x])=>x&&(b.head||b.all)&&!x.head&&!x.all&&!x.cells&&okTerm(strip(b.t))&&words(x.t)>2);if(solo.length>3&&solo.filter(([,x])=>ART1.test(x.t)).length>=solo.length*.4)for(const[b,x]of solo)if(ART1.test(x.t)&&!fromSentence(sentences(x.t)[0],'',true))put({n:b.t,d:x.t,sure:!POOR.test(x.t),head:1},x,b.t+': '+x.t);
  for(const[bi,b]of B.entries()){if(b.cells||b.head)continue;
    let t=b.t,lead=b.lead,def=/^D[eé]finitions?\s*(?:\d[\d.]*)?\s*(?:\(([^)]+)\)|:\s*(?=\p{L}))?\s*[.:–—-]?\s*/iu.exec(t),strong=false;
    if(def&&(def[1]||/\d|:|\.\s*$/.test(def[0]))){t=t.slice(def[0].length);strong=true;lead='';if(def[1]){const x=fromSentence(sentences(t)[0]||'','',true);put({n:def[1],d:x&&flat(strip(x.n))===flat(strip(def[1]))?x.d:t,sure:true},b,b.t);continue}}
    const rest=!strong&&bold(b),S=sentences(t);
    if(rest&&/^\p{Lu}/u.test(rest)&&!fromSentence(S[0],lead,true)){const a=ART1.test(rest)&&!POOR.test(rest);if(dot(b)?a:a||run)put({n:lead,d:rest,sure:dot(b)?a&&dots:true},b,b.t);continue}
    const m=!strong&&pair(b);if(m&&!fromSentence(S[0],lead,true)){const led=lead&&flat(strip(lead)).startsWith(flat(strip(m[1])));put({n:m[1],d:m[2],sure:!!led||words(strip(m[1]))<4&&(ART1.test(m[2])||near(bi))},b,b.t);continue}
    S.forEach((s,i)=>{const x=fromSentence(s,i?'':lead,i===0,b.em);if(x)put({...x,sure:x.sure||strong},b,s)})}
  // one line per word: the surest, then the fullest
  const by=new Map;for(const x of out){const k=flat(x.name).replace(/s$/,''),o=by.get(k);if(o&&!!o.head!==!!x.head&&(o.head?x:o).sure){if(o.head)by.set(k,x);continue}if(!o||x.sure&&!o.sure||x.sure===o.sure&&words(o.def)<4&&words(x.def)>words(o.def))by.set(k,x)}
  const all=B.filter(b=>!b.cells&&!b.head).flatMap(b=>sentences(b.t).map(s=>({s,p:b.p})));
  return[...by.values()].map(x=>({...x,ex:example(x,all)}))}
// a sentence of the document where the word is used, not explained
function example(x,all){const F=[x.name,...x.syn].map(f=>flat(f).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')),re=new RegExp(`(?<![\\p{L}\\p{N}])(?:${F.join('|')})(?:s|x|es)?(?![\\p{L}\\p{N}])`,'u'),me=flat(x.s),d=flat(x.def).slice(0,40);
  const H=all.filter(({s})=>{const f=flat(s),n=words(s);return n>4&&n<36&&!s.includes('?')&&/[.!…]["”»)]?$/.test(s)&&re.test(f)&&!me.includes(f)&&!f.includes(d)&&!/^(?:exercise|exercice|question|definition|figure|table|tableau|note|remarque)/.test(f)&&!(fromSentence(s,'',true)&&flat(strip(fromSentence(s,'',true).n))===flat(x.name))});
  return H.length?tidy(H[0].s).replace(/^[•◦▪●*·–—-]\s*/,''):''}
/* ---- showing the place in the document ---- */
// letters and digits only, so that spaces, hyphens at the end of a line and accents do not matter
const bareOf=c=>c.normalize('NFKD').toLowerCase().replace(/œ/g,'oe').replace(/æ/g,'ae').replace(/[^\p{L}\p{N}]/gu,'');
// finds a sentence in pieces of text: [{i: piece, a: from, b: to}], the longest beginning of it that is there
function locate(T,s){let H='';const at=[];T.forEach((t,i)=>{let k=0;for(const c of t){for(const x of bareOf(c)){H+=x;at.push([i,k,k+c.length])}k+=c.length}});let n=[...s].map(bareOf).join(''),j=-1,full=n.length;if(!n)return{R:[],part:0};
  for(let l=n.length;l>=Math.min(full,18);l=Math.floor(l*.8)){j=H.indexOf(n.slice(0,l));if(j>=0){n=n.slice(0,l);break}}
  if(j<0&&full>60)for(const from of[.25,.5]){const x=n.slice(Math.floor(full*from));j=H.indexOf(x);if(j>=0){n=x;break}}
  if(j<0)return{R:[],part:0};const R=[];for(let k=j;k<j+n.length;k++){const[i,a,b]=at[k],l=R.at(-1);if(l&&l.i===i)l.b=b;else R.push({i,a,b})}return{R,part:n.length/full}}
const isPdf=async f=>/\.pdf$/i.test(f.name||'')||new TextDecoder().decode(await f.slice(0,5).arrayBuffer())==='%PDF-';
// a PDF opened to look at: its pages are drawn, not only read
async function openPdf(f){const L=await import('./pdf.js');L.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.js',document.baseURI).href;try{return await L.getDocument({data:await f.arrayBuffer(),isEvalSupported:false,verbosity:0}).promise}catch(e){throw e?.name==='PasswordException'?'This PDF is locked with a password.':'This PDF could not be opened.'}}
const pageItems=async pg=>(await pg.getTextContent()).items.filter(i=>i.str!==undefined);
// Word, web and text files have no fixed pages: they are shown in parts of about forty paragraphs, slides one by one
function partsOf(B){const out=[];if(B.some(b=>b.p)){for(const b of B)(out[b.p-1]||=[]).push(b);for(let i=0;i<out.length;i++)out[i]||=[];return out}for(let i=0;i<B.length;i+=40)out.push(B.slice(i,i+40));return out}
// changes when definitions are found in another way, so that a saved list is made again
const V=1;
return{V,read,defs,KINDS,sentences,pageAt,flat,locate,isPdf,openPdf,pageItems,partsOf}})();
