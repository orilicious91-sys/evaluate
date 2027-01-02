// The 3D view of a space: draws the things, the axes, the arrows and what the rules make, and lets you draw, move and sculpt them by hand. z goes up.
const Space=(()=>{
let lib;const load=()=>lib||(lib=new Promise((ok,no)=>{if(window.THREE)return ok();const s=document.createElement('script');s.src='three.js';s.onload=()=>ok();s.onerror=()=>{lib=null;s.remove();no(Error('three'))};document.head.append(s)}));
const {dot,cross,len,mul,add}=Rules,sub=(a,b)=>a.map((x,i)=>x-b[i]),unit=a=>mul(1/(len(a)||1),a),half=(x,k=2)=>Math.round(x*k)/k,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),INK='#14284b',LIM=40;
// box: an empty element. on: {pick(sel), start(), move(sel, patch), end(), draw(thing), lost(), stroke(when), brush()}
function mount(box,on){const T=window.THREE;let gl;try{gl=new T.WebGLRenderer({antialias:true,alpha:true})}catch{return null}
  const cv=gl.domElement,tags=document.createElement('div'),note=document.createElement('p');tags.className='tags';note.className='sread';note.hidden=true;cv.tabIndex=0;cv.setAttribute('role','application');cv.setAttribute('aria-label','The 3D space. The arrow keys turn it, plus and minus move closer or away.');box.append(cv,tags,note);gl.setPixelRatio(Math.min(2,devicePixelRatio||1));
  const scene=new T.Scene,cam=new T.PerspectiveCamera(42,1,.1,200),sun=new T.DirectionalLight('#fff',1.5);cam.up.set(0,0,1);sun.position.set(4,-6,10);scene.add(new T.AmbientLight('#fff',1.9),sun);let root=new T.Group;scene.add(root);
  const HOME={az:-1.02,po:1.16,d:13.5,at:[0,0,1.6]},eye={...HOME};let W=1,H=1,S={axes:[],arrows:[],out:[],spans:[],solids:[],notes:[],show:null,clay:null,map:null,sel:null},mode='turn',grab=null,draft=null,raf=0,dead=false;
  /* ---------- drawing ---------- */
  const mats=new Map,mat=(c,o={})=>{const k=c+JSON.stringify(o);if(!mats.has(k))mats.set(k,new T.MeshLambertMaterial({color:c,...o}));return mats.get(k)};
  const rod=new T.CylinderGeometry(1,1,1,12),cone=new T.ConeGeometry(1,1,20),ball=new T.SphereGeometry(1,18,14),shared=new Set([rod,cone,ball]),Y=new T.Vector3(0,1,0),Z=new T.Vector3(0,0,1),v3=a=>new T.Vector3(...a);
  const put=(g,m,p,s,d,from=Y)=>{const x=new T.Mesh(g,m);x.position.set(...p);if(s)x.scale.set(...s);if(d)x.quaternion.setFromUnitVectors(from,v3(d));root.add(x);return x};
  const stick=(a,b,r,m,tip)=>{const d=sub(b,a),L=len(d);if(L<1e-6)return put(ball,m,a,[r*2,r*2,r*2]);const u=mul(1/L,d),h=tip?Math.min(tip,L*.5):0,e=add(b,mul(-h,u));put(rod,m,mul(.5,add(a,e)),[r,L-h,r],u);if(h)put(cone,m,add(b,mul(-h/2,u)),[h*.42,h,h*.42],u)};
  const thin=(P,c,o={})=>{const g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(P.flat(),3));const l=new T.LineSegments(g,new T.LineBasicMaterial({color:c,transparent:true,...o}));root.add(l);return l};
  const paint=(g,f)=>{const p=g.attributes.position,C=new Float32Array(p.count*3);for(let i=0;i<p.count;i++){const c=f(p.getX(i),p.getY(i),p.getZ(i));C.set([c.r,c.g,c.b],i*3)}g.setAttribute('color',new T.BufferAttribute(C,3));return g},many=new T.MeshLambertMaterial({vertexColors:true}),mix=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),t);
  // the two directions of the plane of a circle
  const plane=up=>{const q=new T.Quaternion().setFromUnitVectors(Z,v3(unit(up)));return['X','Y'].map((_,i)=>new T.Vector3(i?0:1,i?1:0,0).applyQuaternion(q).toArray())};
  /* solids stay from one picture to the next; only their place and colour change */
  const solids=new Map,bodies=new T.Group;scene.add(bodies);const LIN=new Float32Array(256).map((_,i)=>{const x=i/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}),linear=c=>{const o=new Float32Array(c.length);for(let i=0;i<o.length;i++)o[i]=LIN[c[i]];return new T.BufferAttribute(o,3)};
  const skin=f=>{const smooth=f.clay||f.k==='ball',g=new T.BufferGeometry;g.setAttribute('position',new T.BufferAttribute(f.p,3));g.setIndex(new T.BufferAttribute(f.i,1));if(f.c)g.setAttribute('color',linear(f.c));if(smooth){g.computeVertexNormals();return g}const o=T.toCreasedNormals(g,.7);g.dispose();return o};
  function place(){const K=new Set;for(const s of S.solids){K.add(s.id);let m=solids.get(s.id);if(!m||m.userData.f!==s.f){if(m){bodies.remove(m);m.geometry.dispose();m.material.dispose()}m=new T.Mesh(skin(s.f),new T.MeshLambertMaterial({side:T.DoubleSide}));m.matrixAutoUpdate=false;m.userData={id:s.id,f:s.f};solids.set(s.id,m);bodies.add(m)}
      const M=m.material,v=!!s.f.c;if(M.vertexColors!==v){M.vertexColors=v;M.needsUpdate=true}M.color.set(v?'#ffffff':s.c);const a=s.a??1;if(M.opacity!==a){M.opacity=a;M.transparent=a<1;M.depthWrite=a>=1;M.needsUpdate=true}m.matrix.copy(Shapes.matrix(s));m.matrixWorldNeedsUpdate=true;m.visible=s.seen!==false&&!S.show}
    for(const[id,m]of solids)if(!K.has(id)){bodies.remove(m);m.geometry.dispose();m.material.dispose();solids.delete(id)}bodies.updateMatrixWorld(true)}
  // the comparison: pieces already in their place, with a colour for each point
  let shown=null,panes=new T.Group;scene.add(panes);function pane(){if(shown===S.show)return;shown=S.show;panes.traverse(x=>{x.geometry?.dispose();x.material?.dispose()});scene.remove(panes);panes=new T.Group;scene.add(panes);for(const o of S.show||[]){const g=new T.BufferGeometry;g.setAttribute('position',new T.BufferAttribute(o.p,3));g.setIndex(new T.BufferAttribute(o.i,1));if(o.c)g.setAttribute('color',linear(o.c));let k=g;if(o.flat){k=T.toCreasedNormals(g,.7);g.dispose()}else g.computeVertexNormals();panes.add(new T.Mesh(k,new T.MeshLambertMaterial({color:o.c?'#ffffff':o.hex,vertexColors:!!o.c,side:T.DoubleSide,...(o.a<1?{transparent:true,opacity:o.a,depthWrite:false}:{})})))}}
  let L=[];const tag=(p,t,c='')=>{if(String(t).trim())L.push([p,String(t),c])};
  function axis(a,o=[0,0,0],chosen,pale){const m=x=>add(x,o),col=x=>Axes.colourOf(x);
    if(a.k==='line'){const A=m(a.a),B=m(a.b),d=sub(B,A),l=len(d);if(l<1e-6)return;const u=mul(1/l,d),strong=Axes.endOf(a.to)==='strong'?'#d2423a':Axes.endOf(a.from)==='strong'?'#d2423a':null,c0=col(a.from)||(Axes.endOf(a.from)==='strong'?strong:null),c1=col(a.to)||(Axes.endOf(a.to)==='strong'?strong:null),h=Math.min(.34,l/2),r=chosen?.07:.05;
      if(c0&&c1){const g=paint(new T.CylinderGeometry(1,1,1,14,24),(x,y)=>mix(c0,c1,y+.5));put(g,many,mul(.5,add(A,add(B,mul(-h,u)))),[r,l-h,r],u);put(cone,mat(c1),add(B,mul(-h/2,u)),[h*.42,h,h*.42],u);put(ball,mat(c0),A,[r*1.5,r*1.5,r*1.5])}else stick(A,B,r,mat(chosen?'#1b4f9c':INK),.34);
      const n=Math.abs(a.hi-a.lo);if(Number.isFinite(n)&&n>=2&&n<=20&&Number.isInteger(n))for(let i=1;i<n;i++){const p=add(A,mul(i/n*l,u)),c=c0&&c1?'#'+mix(c0,c1,i/n).getHexString():INK;put(rod,mat(c),p,[r*2,.03,r*2],u)}
      tag(add(A,mul(-.32,u)),[a.from,a.lo].filter(x=>x!==''&&x!=null).join(' '),'end');tag(add(B,mul(.34,u)),[a.to,a.hi].filter(x=>x!==''&&x!=null).join(' '),'end');const tip=String(a.to??'').trim()===''&&(a.hi===''||a.hi==null),side=Math.abs(u[2])>.9?[.42,.26,0]:[0,0,-.34];tag(tip?add(B,mul(.38,u)):add(add(A,mul((Math.abs(u[2])>.9?.76:.55)*l,u)),side),a.n||'no name yet',a.n?'name':'name none')}
    else{const C=m(a.c),up=unit(a.up),[e1,e2]=plane(up),M=(a.marks||[]).filter(x=>x.trim()),K=M.map(col),all=M.length>1&&K.every(Boolean),r=chosen?.07:.05,g=new T.TorusGeometry(a.r,r,12,120);if(all)paint(g,(x,y)=>{const k=((Math.atan2(y,x)/(2*Math.PI)+1)%1)*M.length,i=Math.floor(k)%M.length;return mix(K[i],K[(i+1)%M.length],k-Math.floor(k))});put(g,all?many:mat(chosen?'#1b4f9c':INK),C,null,up,Z);
      const at=(g,R=a.r)=>add(C,add(mul(Math.cos(g)*R,e1),mul(Math.sin(g)*R,e2)));M.forEach((x,i)=>{const w=i/M.length*2*Math.PI;put(ball,mat(K[i]||INK),at(w),[.12,.12,.12]);tag(at(w,a.r+.42),x,'end')});const gap=M.length?2*Math.PI/M.length:1,w0=-2.35;tag(at(M.length?(Math.floor(w0/gap)+.5)*gap:w0,a.r+(M.length?.75:.45)),a.n||'no name yet',a.n?'name':'name none')}}
  const warp=(f,s)=>p=>{const q=f(p);return q?add(mul(1-s,p),mul(s,q)).map(x=>clamp(x,-60,60)):p};
  function build(){scene.remove(root);root.traverse(x=>{if(x.geometry&&!shared.has(x.geometry))x.geometry.dispose();if(x.isLineSegments)x.material.dispose()});root=new T.Group;scene.add(root);L=[];
    const f=S.map?warp(S.map.f,S.map.s):null,G=[];for(let i=-5;i<=5;i++)for(let j=-5;j<5;j+=f?.5:10){const k=f?j+.5:5;G.push([i,j,0],[i,k,0],[j,i,0],[k,i,0])}
    if(f){const was=[];for(let i=-5;i<=5;i++)was.push([i,-5,0],[i,5,0],[-5,i,0],[5,i,0]);thin(was,'#c9d3e1',{opacity:.55});thin(G.map(f),'#4f7fc4',{opacity:.9});
      // the unit cube shows what happens to volumes
      const E=[];for(const a of[0,1])for(const b of[0,1])for(let k=0;k<1;k+=.125)E.push([k,a,b],[k+.125,a,b],[a,k,b],[a,k+.125,b],[a,b,k],[a,b,k+.125]);for(let i=0;i<E.length;i+=2)stick(f(E[i]),f(E[i+1]),.03,mat('#c98a00'))}
    else thin(G,'#b9c5d6',{opacity:.9});
    put(ball,mat('#586880'),[0,0,0],[.07,.07,.07]);
    for(const s of S.spans){if(!s.b.length||s.b.length>2)continue;if(s.b.length===1)stick(mul(-7,s.b[0]),mul(7,s.b[0]),.028,mat(s.c,{transparent:true,opacity:.45}));else{const[a,b]=s.b,g=new T.BufferGeometry,q=(x,y)=>add(mul(x*5,a),mul(y*5,b));g.setAttribute('position',new T.Float32BufferAttribute([q(-1,-1),q(1,-1),q(1,1),q(-1,-1),q(1,1),q(-1,1)].flat(),3));g.computeVertexNormals();put(g,mat(s.c,{transparent:true,opacity:.2,side:T.DoubleSide,depthWrite:false}),[0,0,0])}tag(mul(s.b.length===1?4.6:4,unit(s.b.length===1?s.b[0]:add(s.b[0],s.b[1]))),s.n,'name')}
    place();pane();
    if(!S.show)for(const a of S.axes)axis(a,undefined,S.sel?.k==='axis'&&S.sel.id===a.id);
    for(const s of S.solids){if(S.show||s.seen===false||S.clay)continue;const on_=S.sel?.k==='thing'&&S.sel.id===s.id,m=solids.get(s.id).matrix,q=(x,y,z)=>new T.Vector3(x,y,z).applyMatrix4(m).toArray();if(on_){const E=[];for(const a of[-.5,.5])for(const b of[-.5,.5])E.push(q(-.5,a,b),q(.5,a,b),q(a,-.5,b),q(a,.5,b),q(a,b,-.5),q(a,b,.5));thin(E,'#1b4f9c',{opacity:.8})}let up=[-.5,.5].flatMap(x=>[-.5,.5].flatMap(y=>[-.5,.5].map(z=>q(x,y,z)))).reduce((n,v)=>Math.max(n,v[2]),-1e9);tag([s.p[0],s.p[1],up+.28],s.n,on_?'name on':'name')}
    for(const s of S.notes)tag(s.p,s.n,S.sel?.k==='thing'&&S.sel.id===s.id?'title on':'title');
    if(!S.show)for(const a of S.arrows){const on_=S.sel?.k==='arrow'&&S.sel.id===a.id;stick([0,0,0],a.v,on_?.065:.05,mat(a.c),.36);if(f)stick([0,0,0],f(a.v),.04,mat(a.c,{transparent:true,opacity:.5}),.32);tag(add(a.v,mul(.36,len(a.v)>.01?unit(a.v):[0,0,1])),a.n,'vec');if(on_&&Math.abs(a.v[2])>.01){const p=[a.v[0],a.v[1],0];thin([a.v,p,[0,0,0],p],'#586880',{opacity:.7})}}
    if(!S.show)for(const a of S.out){stick([0,0,0],a.v,.045,mat(a.c),.36);tag(add(a.v,mul(.36,len(a.v)>.01?unit(a.v):[0,0,1])),a.n,'vec')}
    for(const h of handles())put(ball,mat('#1b4f9c'),h.p,[.12,.12,.12]);
    if(draft){axisOrArrow(draft)}
    draw()}
  const axisOrArrow=d=>{if(d.k==='arrow')stick([0,0,0],d.v,.05,mat('#1b4f9c'),.36);else if(d.k==='line')stick(d.a,d.b,.05,mat('#1b4f9c'),.34);else if(d.r>0)put(new T.TorusGeometry(d.r,.05,10,96),mat('#1b4f9c'),d.c,null,unit(d.up),Z)};
  // what can be pulled: the ends of the chosen axis
  function handles(){const a=S.sel?.k==='axis'&&S.axes.find(a=>a.id===S.sel.id);if(!a||mode!=='turn')return[];if(a.k==='line')return[{p:a.a,f:'a'},{p:a.b,f:'b'}];const[e]=plane(a.up);return[{p:a.c,f:'c'},{p:add(a.c,mul(a.r,e)),f:'r'}]}
  const aim=()=>{const{az,po,d,at}=eye;cam.position.set(at[0]+d*Math.sin(po)*Math.cos(az),at[1]+d*Math.sin(po)*Math.sin(az),at[2]+d*Math.cos(po));cam.lookAt(...at);cam.updateMatrixWorld()};
  const flat=p=>{const v=v3(p).project(cam);return[(v.x+1)/2*W,(1-v.y)/2*H,v.z]};
  const draw=()=>{if(!raf&&!dead)raf=requestAnimationFrame(()=>{raf=0;if(dead)return;aim();gl.render(scene,cam);const K=tags.children;L.forEach(([p,t,c],i)=>{const e=K[i]||tags.appendChild(document.createElement('span')),[x,y,z]=flat(p);if(e.textContent!==t)e.textContent=t;if(e.className!==c)e.className=c;e.hidden=z>1;e.style.transform=`translate(-50%,-50%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`});while(K.length>L.length)K[K.length-1].remove()})};
  const size=()=>{W=box.clientWidth||1;H=box.clientHeight||1;gl.setSize(W,H);cam.aspect=W/H;cam.fov=W<H*1.1?42*Math.min(1.35,1.1*H/W):42;cam.updateProjectionMatrix();draw()};const ro=new ResizeObserver(size);ro.observe(box);
  /* ---------- hands ---------- */
  const ray=(x,y)=>{aim();const o=cam.position.toArray(),p=new T.Vector3(x/W*2-1,1-y/H*2,.5).unproject(cam).toArray();return{o,d:unit(sub(p,o))}};
  const onPlane=(x,y,p,n)=>{const{o,d}=ray(x,y),k=dot(d,n);if(Math.abs(k)<.04)return null;const s=dot(sub(p,o),n)/k;return s>0?add(o,mul(s,d)):null};
  const onLine=(x,y,p,u)=>{const{o,d}=ray(x,y),w=sub(o,p),b=dot(d,u),q=1-b*b;return q<1e-4?0:(dot(w,u)-b*dot(w,d))/q};
  const keepIn=(p,k)=>p.map(x=>clamp(half(x,k),-LIM,LIM)),far=(x,y,p)=>{const[a,b,z]=flat(p);return z>1?1e9:Math.hypot(a-x,b-y)};
  const farLine=(x,y,a,b,n=24)=>{let m=1e9;for(let i=0;i<=n;i++)m=Math.min(m,far(x,y,add(mul(1-i/n,a),mul(i/n,b))));return m};
  // where a new axis starts: on something near the finger, otherwise on the floor
  function begin(x,y){let best=[22,null,null];const see=(p,l)=>{const d=far(x,y,p);if(d<best[0])best=[d,p,l]};aim();for(const a of S.axes)if(a.k==='line'){const d=sub(a.b,a.a),n=Math.max(1,Math.round(len(d)*2));for(let i=0;i<=n;i++)see(add(a.a,mul(i/n,d)),a)}else see(a.c,null);see([0,0,0],S.axes.find(a=>a.k==='line'&&len(a.a)<.01||a.k==='line'&&len(a.b)<.01));if(best[1])return{p:best[1],l:best[2]};const p=onPlane(x,y,[0,0,0],[0,0,1]);return p&&{p:[...keepIn(p).slice(0,2),0],l:null}}
  // a pull up or down on the screen lifts; any other way slides at the same height
  const way=(p,dx,dy)=>{const a=flat(p),b=flat(add(p,[0,0,1])),z=[b[0]-a[0],b[1]-a[1]],l=Math.hypot(...z)*Math.hypot(dx,dy);return l>1e-3&&Math.abs(z[0]*dx+z[1]*dy)/l>.93?'up':'flat'};
  function follow(g,x,y){if(!g.way){if(Math.hypot(x-g.x,y-g.y)<7)return null;g.way=way(g.p,x-g.x,y-g.y);g.k=g.way==='up'?onLine(g.x,g.y,g.p,[0,0,1]):onPlane(g.x,g.y,g.p,[0,0,1])}
    if(g.way==='up')return keepIn(add(g.p,[0,0,onLine(x,y,g.p,[0,0,1])-g.k]),g.fine);const q=onPlane(x,y,g.p,[0,0,1]);return q&&g.k?[...keepIn(add(g.p,sub(q,g.k)),g.fine).slice(0,2),g.p[2]]:null}
  // the solid under the finger
  const cast=new T.Raycaster,under=(x,y,L=[...solids.values()].filter(m=>m.visible))=>{aim();cast.setFromCamera(new T.Vector2(x/W*2-1,1-y/H*2),cam);return cast.intersectObjects(L,false)[0]||null};
  /* clay: the brush */
  const round=document.createElement('i');round.className='brush';round.hidden=true;box.append(round);
  const spot=(x,y)=>{const m=S.clay&&solids.get(S.clay),h=m&&under(x,y,[m]);if(!h)return null;const inv=new T.Matrix4().copy(m.matrix).invert(),at=h.point.clone().applyMatrix4(inv).toArray(),N=m.geometry.attributes.normal,n=new T.Vector3;for(const k of[h.face.a,h.face.b,h.face.c])n.add(new T.Vector3().fromBufferAttribute(N,k));return{m,inv,at,n:n.normalize().toArray(),p:h.point.toArray()}};
  const ringAt=(x,y,s)=>{const b=on.brush();round.hidden=!s;if(!s)return;const a=flat(s.p),e=new T.Vector3().setFromMatrixColumn(cam.matrixWorld,0).multiplyScalar(b.r).add(v3(s.p)).toArray(),c=flat(e),d=2*Math.hypot(c[0]-a[0],c[1]-a[1]);round.style.cssText=`width:${d}px;height:${d}px;transform:translate(-50%,-50%) translate(${x}px,${y}px)`};
  const renewClay=m=>{const g=m.geometry,f=m.userData.f;g.attributes.position.needsUpdate=true;if(f.c){if(!m.material.vertexColors){m.material.vertexColors=true;m.material.color.set('#ffffff');m.material.needsUpdate=true}g.setAttribute('color',linear(f.c))}g.computeVertexNormals();g.boundingSphere=null;draw()};
  function dab(s,by){const b=on.brush(),z=S.solids.find(x=>x.id===S.clay).s,k=Math.max(...z);if(Shapes.touch(s.m.userData.f,{...b,r:b.r/k,at:s.at,n:s.n,by}))renewClay(s.m)}
  const tell=t=>{note.hidden=!t;note.textContent=t||''};const fingers=new Map;let two=null;
  const where=e=>{const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
  cv.addEventListener('pointerdown',e=>{if(e.button>2)return;const[x,y]=where(e);fingers.set(e.pointerId,[x,y]);try{cv.setPointerCapture(e.pointerId)}catch{}cv.focus({preventScroll:true});
    if(fingers.size===2){if(grab?.edit&&grab.moved)on.end();if(grab?.clay)on.stroke('end');grab=draft=null;tell();const[a,b]=[...fingers.values()];two={d:Math.hypot(a[0]-b[0],a[1]-b[1]),m:[(a[0]+b[0])/2,(a[1]+b[1])/2],e:{...eye}};return build()}if(fingers.size>2)return;
    const near=e.pointerType==='mouse'?14:26;aim();
    if(e.button||e.shiftKey){grab={pan:1,x,y,e:{...eye}};return}
    if(mode==='clay'){const s=spot(x,y);if(s){on.stroke('start');const b=on.brush();grab={clay:1,s,last:s.p};if(b.k!=='move')dab(s)}else grab={turn:1,x,y,e:{...eye},near};return}
    if(mode==='arrow'){const p=onPlane(x,y,[0,0,0],[0,0,1]);if(p){grab={new:1};draft={k:'arrow',v:[...keepIn(p).slice(0,2),0]};tell(Rules.show(draft.v));build()}return}
    if(mode!=='turn'){const s=begin(x,y);if(!s)return;grab={new:1,p:s.p,x,y,l:s.l};draft=mode==='line'?{k:'line',a:s.p,b:s.p}:{k:'ring',c:s.p,up:s.l?unit(sub(s.l.b,s.l.a)):[0,0,1],r:0};return}
    const h=handles().map(h=>[far(x,y,h.p),h]).sort((a,b)=>a[0]-b[0])[0];if(h&&h[0]<near){const a=S.axes.find(a=>a.id===S.sel.id);grab={edit:1,sel:S.sel,f:h[1].f,a:structuredClone(a),p:h[1].p,x,y};return}
    const t=S.arrows.map(a=>[far(x,y,a.v),a]).sort((a,b)=>a[0]-b[0])[0];if(t&&t[0]<near){on.pick({k:'arrow',id:t[1].id});grab={edit:1,sel:{k:'arrow',id:t[1].id},f:'v',p:t[1].v,x,y};return}
    const u=!S.show&&under(x,y);if(u&&S.sel?.k==='thing'&&S.sel.id===u.object.userData.id){const s=S.solids.find(s=>s.id===S.sel.id);grab={edit:1,sel:S.sel,f:'p',p:s.p,x,y,fine:10};return}const w=S.notes.find(s=>far(x,y,s.p)<near+6);if(w&&S.sel?.id===w.id){grab={edit:1,sel:S.sel,f:'p',p:w.p,x,y,fine:10};return}
    grab={turn:1,x,y,e:{...eye},near}});
  cv.addEventListener('pointermove',e=>{if(!fingers.has(e.pointerId)){if(e.pointerType==='mouse'&&mode==='turn'){const[x,y]=where(e);aim();cv.style.cursor=handles().some(h=>far(x,y,h.p)<14)||S.arrows.some(a=>far(x,y,a.v)<14)||S.sel?.k==='thing'&&under(x,y)?.object.userData.id===S.sel.id?'move':'grab'}else if(e.pointerType==='mouse'&&mode==='clay'){const[x,y]=where(e);ringAt(x,y,spot(x,y))}return}const[x,y]=where(e);fingers.set(e.pointerId,[x,y]);
    if(two&&fingers.size===2){const[a,b]=[...fingers.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];eye.d=clamp(two.e.d*two.d/Math.max(20,d),1.2,120);slide(two.e,m[0]-two.m[0],m[1]-two.m[1]);return draw()}
    const g=grab;if(!g)return;
    if(g.clay){const b=on.brush();if(b.k==='move'){const n=cam.getWorldDirection(new T.Vector3).toArray(),p=onPlane(x,y,g.last,n);if(!p)return;const A=v3(g.last).applyMatrix4(g.s.inv),B=v3(p).applyMatrix4(g.s.inv);dab({...g.s,at:A.toArray()},[B.x-A.x,B.y-A.y,B.z-A.z]);g.last=p;return}const s=spot(x,y);ringAt(x,y,s);if(s&&len(sub(s.p,g.last))>b.r*.12){dab(s);g.last=s.p}return}
    if(g.pan){slide(g.e,x-g.x,y-g.y);return draw()}
    if(g.turn){if(!g.on&&Math.hypot(x-g.x,y-g.y)<4)return;g.on=1;eye.az=g.e.az-(x-g.x)*.0085;eye.po=clamp(g.e.po-(y-g.y)*.0085,.02,3.1);return draw()}
    if(g.new){if(draft.k==='arrow'){const p=onPlane(x,y,[0,0,0],[0,0,1]);if(p)draft.v=[...keepIn(p).slice(0,2),0];tell(Rules.show(draft.v))}else if(draft.k==='line'){const p=follow(g,x,y);if(p){draft.b=p;tell((g.way==='up'?'Up and down: ':'Flat: ')+Rules.show(p))}}else{const p=onPlane(x,y,draft.c,draft.up);if(p){draft.r=clamp(half(len(sub(p,draft.c))),0,LIM);tell('Radius '+Rules.num(draft.r))}}return build()}
    if(g.edit){if(!g.moved){if(Math.hypot(x-g.x,y-g.y)<5)return;g.moved=1;on.start()}
      if(g.f==='r'){const p=onPlane(x,y,g.a.c,unit(g.a.up));if(p){const r=clamp(half(len(sub(p,g.a.c))),.5,LIM);tell('Radius '+Rules.num(r));on.move(g.sel,{r})}return}
      const p=follow(g,x,y);if(p){tell((g.way==='up'?'Up and down: ':'Flat: ')+Rules.show(p));on.move(g.sel,{[g.f]:p})}}});
  const slide=(e0,dx,dy)=>{const k=eye.d*.00155*(600/H),{az,po}=e0,r=[-Math.sin(az),Math.cos(az),0],u=[-Math.cos(po)*Math.cos(az),-Math.cos(po)*Math.sin(az),Math.sin(po)];eye.at=add(e0.at,add(mul(-dx*k,r),mul(dy*k,u)))};
  const up=e=>{if(!fingers.delete(e.pointerId))return;if(two){if(!fingers.size)two=null;grab=null;return}const g=grab,[x,y]=where(e);grab=null;tell();if(!g)return;
    if(g.new){const d=draft;draft=null;const ok=e.type==='pointerup'&&(d.k==='arrow'?len(d.v)>0:d.k==='line'?len(sub(d.b,d.a))>=.5:d.r>=.5);if(ok)on.draw(d);else{build();if(e.type==='pointerup')on.lost(d.k)}return}
    if(g.clay){if(e.pointerType!=='mouse')round.hidden=true;return on.stroke('end')}
    if(g.edit&&g.moved)return on.end();if(g.edit)return;
    if(g.turn&&!g.on&&mode!=='clay'&&!S.show){aim();const u=under(x,y);let b=[u?g.near*.5:g.near,u?{k:'thing',id:u.object.userData.id}:null];for(const s of S.notes){const d=far(x,y,s.p);if(d<g.near+6)b=[Math.min(d,g.near*.5),{k:'thing',id:s.id}]}for(const a of S.axes){const d=a.k==='line'?farLine(x,y,a.a,a.b):Math.min(...Array.from({length:48},(_,i)=>{const[p,q]=plane(a.up),w=i/48*2*Math.PI;return far(x,y,add(a.c,add(mul(a.r*Math.cos(w),p),mul(a.r*Math.sin(w),q))))}));if(d<b[0])b=[d,{k:'axis',id:a.id}]}for(const a of S.arrows){const d=farLine(x,y,[0,0,0],a.v);if(d<b[0]-3)b=[d,{k:'arrow',id:a.id}]}on.pick(b[1])}};
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);cv.addEventListener('contextmenu',e=>e.preventDefault());
  cv.addEventListener('wheel',e=>{e.preventDefault();eye.d=clamp(eye.d*Math.exp(clamp(e.deltaY,-120,120)*.0016),1.2,120);draw()},{passive:false});
  cv.addEventListener('keydown',e=>{const s={ArrowLeft:[.12,0],ArrowRight:[-.12,0],ArrowUp:[0,-.1],ArrowDown:[0,.1]}[e.key];if(s){eye.az+=s[0];eye.po=clamp(eye.po+s[1],.02,3.1)}else if('+='.includes(e.key))eye.d=clamp(eye.d*.88,1.2,120);else if(e.key==='-')eye.d=clamp(eye.d*1.14,1.2,120);else return;e.preventDefault();draw()});
  cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',build);size();
  // the outline of everything that is there now, or of the clay while it is sculpted
  const points=()=>{const P=[];if(S.show){for(const o of S.show)for(let i=0;i<o.p.length;i+=63)P.push([o.p[i],o.p[i+1],o.p[i+2]]);return P}
    for(const s of S.solids)if(s.seen!==false&&(!S.clay||S.clay===s.id))for(const x of[-.5,.5])for(const y of[-.5,.5])for(const z of[-.5,.5])P.push(new T.Vector3(x,y,z).applyMatrix4(Shapes.matrix(s)).toArray());
    for(const a of S.axes)a.k==='line'?P.push(a.a,a.b):P.push(...plane(a.up).flatMap(e=>[add(a.c,mul(a.r,e)),add(a.c,mul(-a.r,e))]));for(const a of[...S.arrows,...S.out])P.push([0,0,0],a.v);for(const s of S.notes)P.push(s.p);return P};
  return{set(x){Object.assign(S,x);build()},mode(m){mode=m;cv.style.cursor=m==='turn'?'grab':'crosshair';draft=grab=null;round.hidden=true;build()},fresh(id){const m=solids.get(id);if(m)renewClay(m)},view(o){if(o==='all'){const P=points();
      if(P.length<2)o='home';else{const lo=[0,1,2].map(i=>Math.min(...P.map(p=>p[i]))),hi=[0,1,2].map(i=>Math.max(...P.map(p=>p[i]))),R=Math.max(1,len(sub(hi,lo))/2);Object.assign(eye,{at:mul(.5,add(lo,hi)),d:clamp(R/Math.sin(cam.fov*Math.PI/360)/Math.min(1,W/H)*1.12,4,120)});return draw()}}
    Object.assign(eye,o==='top'?{az:-Math.PI/2,po:.02}:o==='home'?HOME:o);draw()},
    // true when what is left is out of the picture, or too small to be seen
    gone(){const P=points();if(P.length<2)return false;aim();const Q=P.map(flat).filter(q=>q[2]<1);if(!Q.length)return true;const X=Q.map(q=>q[0]),Y=Q.map(q=>q[1]),a=Math.min(...X),b=Math.max(...X),c=Math.min(...Y),d=Math.max(...Y);return b<0||a>W||d<0||c>H||Math.max(b-a,d-c)<.12*Math.min(W,H)},at:flat,eye,
    end(){dead=true;cancelAnimationFrame(raf);ro.disconnect();[root,bodies,panes].forEach(r=>r.traverse(x=>{if(x.geometry&&!shared.has(x.geometry))x.geometry.dispose()}));shared.forEach(g=>g.dispose());gl.dispose();gl.forceContextLoss?.();box.replaceChildren()}}}
return{load,mount}})();
