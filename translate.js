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
