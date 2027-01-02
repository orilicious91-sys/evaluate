// The liquids of a space: drops that push each other away when too close and hold together when a little apart, and the smooth skin drawn around them. Only calculation, no AI.
// A liquid is kept as {x: places of its drops measured from its centre, in parts of its size; sd: the distance between drops, in the same unit; c: the colour of each drop, or null}.
const Water=(()=>{
const REACH=2.1,CELL=.75,{sqrt,min,max,floor,exp,log,abs,PI,cbrt}=Math;
/* ---------- the drops ---------- */
function pool(cap=3200){
  let n=0,s=.14,h=s*REACH,L=[];const X=new Float32Array(cap*3),V=new Float32Array(cap*3),X0=new Float32Array(cap*3),D=new Float32Array(cap*3),C=new Float32Array(cap*3),O=new Uint8Array(cap),R=new Float32Array(cap),N=new Float32Array(cap),W=new Float32Array(cap);
  const PM=cap*46,pi=new Int32Array(PM),pj=new Int32Array(PM),pq=new Float32Array(PM),px=new Float32Array(PM),py=new Float32Array(PM),pz=new Float32Array(PM);let pn=0;
  const HS=1<<14,start=new Int32Array(HS+1),item=new Int32Array(cap),key=new Int32Array(cap),gx=new Int32Array(cap),gy=new Int32Array(cap),gz=new Int32Array(cap);
  const hash=(a,b,c)=>((a*73856093)^(b*19349663)^(c*83492791))&HS-1;
  // who is near whom: each pair is found once, from half of the boxes around a drop
  const HALF=[];for(let u=-1;u<2;u++)for(let v=-1;v<2;v++)for(let w=-1;w<2;w++)if(u>0||u===0&&(v>0||v===0&&w>0))HALF.push(u,v,w);
  const TH=new Float32Array(cap),SX=new Float32Array(cap),SY=new Float32Array(cap),SZ=new Float32Array(cap);
  function pairs(){start.fill(0);const ih=1/h;for(let i=0;i<n;i++){const a=floor(X[i*3]*ih),b=floor(X[i*3+1]*ih),c=floor(X[i*3+2]*ih);gx[i]=a;gy[i]=b;gz[i]=c;start[key[i]=hash(a,b,c)]++}let t=0;for(let k=0;k<=HS;k++){const c=start[k];start[k]=t;t+=c}for(let i=0;i<n;i++)item[start[key[i]]++]=i;for(let k=HS;k>0;k--)start[k]=start[k-1];start[0]=0;
    for(let m=0;m<n;m++){const i=item[m]*3;SX[m]=X[i];SY[m]=X[i+1];SZ[m]=X[i+2]}
    pn=0;const h2=h*h;let m0=0;while(m0<n){const i0=item[m0],a=gx[i0],b=gy[i0],c=gz[i0],e0=start[key[i0]+1];let m1=m0+1,same=true;while(m1<e0){const j=item[m1];if(gx[j]!==a||gy[j]!==b||gz[j]!==c){same=false;break}m1++}
      // the drops m0..m1 share a box
      for(let m=m0;m<m1;m++){for(let q=m+1;q<m1;q++)near(m,q,h2);if(!same)for(let q=m1;q<e0;q++){const j=item[q];if(gx[j]===a&&gy[j]===b&&gz[j]===c)near(m,q,h2)}}
      for(let f=0;f<39;f+=3){const A=a+HALF[f],B=b+HALF[f+1],E=c+HALF[f+2],k=hash(A,B,E);for(let q=start[k],e=start[k+1];q<e;q++){const j=item[q];if(gx[j]!==A||gy[j]!==B||gz[j]!==E)continue;const x=SX[q],y=SY[q],z=SZ[q];for(let m=m0;m<m1;m++){const dx=x-SX[m],dy=y-SY[m],dz=z-SZ[m],d2=dx*dx+dy*dy+dz*dz;if(d2<h2&&pn<PM)keep(item[m],j,dx,dy,dz,d2)}}}
      m0=m1}
    for(let k=0;k<pn;k++){const d=sqrt(pq[k])||1e-6,w=1/d;pq[k]=1-d*ih;px[k]*=w;py[k]*=w;pz[k]*=w}}
  const keep=(i,j,dx,dy,dz,d2)=>{pi[pn]=i*3;pj[pn]=j*3;pq[pn]=d2;px[pn]=dx;py[pn]=dy;pz[pn]=dz;pn++},near=(m,q,h2)=>{const dx=SX[q]-SX[m],dy=SY[q]-SY[m],dz=SZ[q]-SZ[m],d2=dx*dx+dy*dy+dz*dz;if(d2<h2&&pn<PM)keep(item[m],item[q],dx,dy,dz,d2)};
  const K={rest:P0.rest,k:P0.k,kn:P0.kn};
  function step(dt,o={}){const sub=o.sub||2,q=dt/sub;for(let z=0;z<sub;z++)one(q,o)}
  function one(dt,o){const vmax=1.1*s/dt;
    // thick or runny: neighbours share their speed
    for(let k=0;k<pn;k++){const i=pi[k],j=pj[k],w=(.012+(TH[i/3|0]+TH[j/3|0])*.22)*pq[k],x=(V[j]-V[i])*w,y=(V[j+1]-V[i+1])*w,z=(V[j+2]-V[i+2])*w;V[i]+=x;V[i+1]+=y;V[i+2]+=z;V[j]-=x;V[j+1]-=y;V[j+2]-=z}
    // two colours that meet go into each other, a little at each step
    if(o.mix)for(let k=0;k<pn;k++){const i=pi[k],j=pj[k],w=.02*pq[k];for(let d=0;d<3;d++){const e=(C[j+d]-C[i+d])*w;C[i+d]+=e;C[j+d]-=e}}
    o.force?.(X,V,dt,n);
    for(let i=0;i<n*3;i+=3){const v=sqrt(V[i]**2+V[i+1]**2+V[i+2]**2);if(v>vmax){const k=vmax/v;V[i]*=k;V[i+1]*=k;V[i+2]*=k}X0[i]=X[i];X0[i+1]=X[i+1];X0[i+2]=X[i+2];X[i]+=V[i]*dt;X[i+1]+=V[i+1]*dt;X[i+2]+=V[i+2]*dt}
    pairs();R.fill(0,0,n);N.fill(0,0,n);D.fill(0,0,n*3);
    for(let k=0;k<pn;k++){const q=pq[k],a=q*q,b=a*q,i=pi[k]/3|0,j=pj[k]/3|0;R[i]+=a;R[j]+=a;N[i]+=b;N[j]+=b}
    for(let k=0;k<pn;k++){const q=pq[k],i3=pi[k],j3=pj[k],i=i3/3|0,j=j3/3|0,d=s*q*(K.k*(R[i]+R[j]-2*K.rest)+K.kn*(N[i]+N[j])*q)*.5,x=px[k]*d,y=py[k]*d,z=pz[k]*d;D[i3]-=x;D[i3+1]-=y;D[i3+2]-=z;D[j3]+=x;D[j3+1]+=y;D[j3+2]+=z}
    const lim=.35*s;for(let i=0;i<n*3;i+=3){const l=sqrt(D[i]**2+D[i+1]**2+D[i+2]**2),k=l>lim?lim/l:1;X[i]+=D[i]*k;X[i+1]+=D[i+1]*k;X[i+2]+=D[i+2]*k}
    o.solid?.(X,V,dt,n,X0);const id=1/dt;for(let i=0;i<n*3;i++)V[i]=(X[i]-X0[i])*id}
  return{X,V,C,O,K,TH,get n(){return n},set n(v){n=v},get s(){return s},set s(v){s=v;h=s*REACH},R,step,pairs,get pn(){return pn},cap}}
const P0={rest:5.2,k:.014,kn:.06};
/* ---------- the skin ---------- */
// a smooth closed surface around the drops. It works on small blocks of space, only where there are drops, so a liquid can spread as far as it likes
function skinner(cell=CELL){const B=8,BB=512,RAD=2,slots=[],map=new Map;let used=0;const U=new Float32Array(729),KX=[],far=1e3;let P=new Float32Array(3*6000),M=new Float32Array(3*6000),Q=new Float32Array(3*6000),C=new Float32Array(3*6000),A=new Uint16Array(6000),I=new Uint32Array(6*6000);
  const keyOf=(a,b,c)=>((a+2048)*4096+b+2048)*4096+c+2048;
  const block=(a,b,c)=>{const k=keyOf(a,b,c);let q=map.get(k);if(q)return q;q=slots[used];if(!q)slots[used]=q={f:new Float32Array(BB*4),c:null,v:new Int32Array(BB)};else q.f.fill(0);used++;q.a=a;q.b=b;q.e=c;q.v.fill(-1);q.col=false;map.set(k,q);return q};
  return function skin(X,n,s,cols){const g=cell*s,ig=1/g,r=RAD*s,r2=r*r,ir2=1/r2,size=.8*s;map.clear();used=0;
    for(let i=0;i<n;i++){const x=X[i*3],y=X[i*3+1],z=X[i*3+2],x0=Math.ceil((x-r)*ig),x1=floor((x+r)*ig),y0=Math.ceil((y-r)*ig),y1=floor((y+r)*ig),z0=Math.ceil((z-r)*ig),z1=floor((z+r)*ig);
      for(let a=x0>>3;a<=x1>>3;a++)for(let b=y0>>3;b<=y1>>3;b++)for(let c=z0>>3;c<=z1>>3;c++){const q=block(a,b,c),f=q.f,X0=a*8,Y0=b*8,Z0=c*8,xa=max(x0,X0),xb=min(x1,X0+7),ya=max(y0,Y0),yb=min(y1,Y0+7),za=max(z0,Z0),zb=min(z1,Z0+7);let h=null;if(cols){if(!q.c)q.c=new Float32Array(BB*3);if(!q.col){q.c.fill(0);q.col=true}h=q.c}
        for(let u=xa;u<=xb;u++){const dx=u*g-x,dx2=dx*dx;for(let v=ya;v<=yb;v++){const dy=v*g-y,d2=dx2+dy*dy;if(d2>=r2)continue;let o=(((u-X0)<<6)|((v-Y0)<<3)|(za-Z0));for(let w=za;w<=zb;w++,o++){const dz=w*g-z,e=1-(d2+dz*dz)*ir2;if(e<=0)continue;const k=e*e*e,p=o<<2;f[p]+=k;f[p+1]-=k*dx;f[p+2]-=k*dy;f[p+3]-=k*dz;if(h){const t=o*3;h[t]+=k*cols[i*3];h[t+1]+=k*cols[i*3+1];h[t+2]+=k*cols[i*3+2]}}}}}}
    // how far each point of the grid is from the liquid: below 0 inside it
    const at=(q,o)=>{const f=q.f,p=o<<2,w=f[p];if(w<1e-5)return size*2;const k=1/w;return sqrt((f[p+1]*f[p+1]+f[p+2]*f[p+2]+f[p+3]*f[p+3])*k*k)-size};
    for(let m=0;m<used;m++){const q=slots[m];if(!q.d)q.d=new Float32Array(BB);for(let o=0;o<BB;o++)q.d[o]=at(q,o)}
    // the skin also crosses boxes that only touch a block with drops
    const n0=used;let nv=0,ni=0;const E=new Float32Array(8),list=[];for(let m=0;m<n0;m++){const q=slots[m];for(let a=-1;a<=0;a++)for(let b=-1;b<=0;b++)for(let c=-1;c<=0;c++)if(a||b||c){const k=keyOf(q.a+a,q.b+b,q.e+c);if(!map.has(k)){const z=block(q.a+a,q.b+b,q.e+c);if(!z.d)z.d=new Float32Array(BB);z.d.fill(size*2)}}}
    for(let m=0;m<used;m++){const q=slots[m],nb=[];for(let a=0;a<2;a++)for(let b=0;b<2;b++)for(let c=0;c<2;c++)nb.push(a||b||c?map.get(keyOf(q.a+a,q.b+b,q.e+c)):q);
      let lo=1,hi=-1;for(let a=0;a<9;a++)for(let b=0;b<9;b++)for(let c=0;c<9;c++){const z=nb[(a>>3)*4+(b>>3)*2+(c>>3)],d=z?z.d[((a&7)<<6)|((b&7)<<3)|(c&7)]:size*2;U[a*81+b*9+c]=d;if(d<lo)lo=d;if(d>hi)hi=d}if(lo>=0||hi<0)continue;
      for(let a=0;a<8;a++)for(let b=0;b<8;b++)for(let c=0;c<8;c++){const o=a*81+b*9+c;E[0]=U[o];E[1]=U[o+1];E[2]=U[o+9];E[3]=U[o+10];E[4]=U[o+81];E[5]=U[o+82];E[6]=U[o+90];E[7]=U[o+91];let k=0;for(let e=0;e<8;e++)if(E[e]<0)k|=1<<e;if(!k||k===255)continue;
        let x=0,y=0,z=0,t=0;for(let e=0;e<36;e+=3){const p=EDGE[e],w=EDGE[e+1],ax=EDGE[e+2],A_=E[p],B_=E[w];if(A_<0===B_<0)continue;const f=A_/(A_-B_);x+=(p>>2&1)+(ax===4?f:0);y+=(p>>1&1)+(ax===2?f:0);z+=(p&1)+(ax===1?f:0);t++}
        if(nv*3+3>P.length){const gr=T=>{const N=new T.constructor(T.length*2);N.set(T);return N};P=gr(P);M=gr(M);Q=gr(Q);C=gr(C);A=gr(A)}const u=nv*3;P[u]=(q.a*8+a+x/t)*g;P[u+1]=(q.b*8+b+y/t)*g;P[u+2]=(q.e*8+c+z/t)*g;
        if(cols){let w=0,c0=0,c1=0,c2=0;for(let e=0;e<8;e++){const z=nb[(a+(e>>2&1)>>3)*4+(b+(e>>1&1)>>3)*2+(c+(e&1)>>3)];if(!z?.col)continue;const i=((a+(e>>2&1)&7)<<6)|((b+(e>>1&1)&7)<<3)|(c+(e&1)&7);w+=z.f[i<<2];c0+=z.c[i*3];c1+=z.c[i*3+1];c2+=z.c[i*3+2]}w=w||1;C[u]=c0/w;C[u+1]=c1/w;C[u+2]=c2/w}
        q.v[(a<<6)|(b<<3)|c]=nv++}
      list.push(q)}
    const vid=(q,a,b,c)=>{if(a>=0&&b>=0&&c>=0)return q.v[(a<<6)|(b<<3)|c];const z=map.get(keyOf(q.a+(a>>3),q.b+(b>>3),q.e+(c>>3)));return z?z.v[((a&7)<<6)|((b&7)<<3)|(c&7)]:-1};
    for(const q of slots.slice(0,used)){const nx=map.get(keyOf(q.a+1,q.b,q.e)),ny=map.get(keyOf(q.a,q.b+1,q.e)),nz=map.get(keyOf(q.a,q.b,q.e+1)),d=q.d;
      for(let a=0;a<8;a++)for(let b=0;b<8;b++)for(let c=0;c<8;c++){const o=(a<<6)|(b<<3)|c,v=d[o],s0=v<0;for(let x=0;x<3;x++){const w=x===0?a<7?d[o+64]:nx?nx.d[o-448]:1:x===1?b<7?d[o+8]:ny?ny.d[o-56]:1:c<7?d[o+1]:nz?nz.d[o-7]:1;if(s0===w<0)continue;
          const e=vid(q,a,b,c),f=x===0?vid(q,a,b-1,c):x===1?vid(q,a,b,c-1):vid(q,a-1,b,c),h=x===0?vid(q,a,b,c-1):x===1?vid(q,a-1,b,c):vid(q,a,b-1,c),i=x===0?vid(q,a,b-1,c-1):x===1?vid(q,a-1,b,c-1):vid(q,a-1,b-1,c);if(e<0||f<0||h<0||i<0)continue;if(ni+6>I.length){const N=new Uint32Array(I.length*2);N.set(I);I=N}
          if(s0){I[ni]=e;I[ni+1]=f;I[ni+2]=i;I[ni+3]=e;I[ni+4]=i;I[ni+5]=h}else{I[ni]=e;I[ni+1]=i;I[ni+2]=f;I[ni+3]=e;I[ni+4]=h;I[ni+5]=i}ni+=6}}}
    // silk: each point goes towards the middle of its neighbours, then a little back, so that it does not shrink
    for(const w of[.62,-.5,.62]){Q.fill(0,0,nv*3);A.fill(0,0,nv);for(let k=0;k<ni;k+=3)for(let e=0;e<3;e++){const a=I[k+e]*3,b=I[k+(e+1)%3]*3;Q[a]+=P[b];Q[a+1]+=P[b+1];Q[a+2]+=P[b+2];A[a/3]++}for(let v=0;v<nv;v++){const c=A[v];if(!c)continue;const u=v*3;for(let d=0;d<3;d++)P[u+d]+=w*(Q[u+d]/c-P[u+d])}}
    M.fill(0,0,nv*3);for(let k=0;k<ni;k+=3){const a=I[k]*3,b=I[k+1]*3,c=I[k+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;M[a]+=x;M[a+1]+=y;M[a+2]+=z;M[b]+=x;M[b+1]+=y;M[b+2]+=z;M[c]+=x;M[c+1]+=y;M[c+2]+=z}for(let k=0;k<nv*3;k+=3){const l=sqrt(M[k]**2+M[k+1]**2+M[k+2]**2)||1;M[k]/=l;M[k+1]/=l;M[k+2]/=l}
    // the way it bends light is smoothed too
    for(let w=0;w<3;w++){Q.set(M.subarray(0,nv*3));for(let k=0;k<ni;k+=3)for(let e=0;e<3;e++){const a=I[k+e]*3,b=I[k+(e+1)%3]*3;Q[a]+=M[b]*.4;Q[a+1]+=M[b+1]*.4;Q[a+2]+=M[b+2]*.4}for(let k=0;k<nv*3;k+=3){const l=sqrt(Q[k]**2+Q[k+1]**2+Q[k+2]**2)||1;M[k]=Q[k]/l;M[k+1]=Q[k+1]/l;M[k+2]=Q[k+2]/l}}
    return{p:P,n:M,c:cols?C:null,i:I,nv,ni}}}
/* ---------- solids, seen from a drop ---------- */
// each answers how far a place is from its surface (below 0 inside), and puts in G the way out. Places are measured from the middle of the solid, unturned, in real size
const G=[0,0,1];
const box2=(x,y,a,b)=>{const u=abs(x)-a,v=abs(y)-b;if(u>0&&v>0){const l=sqrt(u*u+v*v)||1;G[0]=x<0?-u/l:u/l;G[2]=v/l*(y<0?-1:1);return l}if(u>v){G[0]=x<0?-1:1;G[2]=0;return u}G[0]=0;G[2]=y<0?-1:1;return v};
// turns an answer in (distance from the axis, height) into one in space
const spin=(x,y,rx,ry,d)=>{const a=x/(rx*rx),b=y/(ry*ry),l=sqrt(a*a+b*b)||1e-9,g=G[0];G[0]=g*a/l;G[1]=g*b/l;return d};
function shape(f,s,o={}){const[a,b,c]=s.map(x=>x/2),rm=(a+b)/2;
  if(f.k==='box')return(x,y,z)=>{const u=abs(x)-a,v=abs(y)-b,w=abs(z)-c;if(u>0||v>0||w>0){const p=max(u,0),q=max(v,0),r=max(w,0),l=sqrt(p*p+q*q+r*r);G[0]=p/l*(x<0?-1:1);G[1]=q/l*(y<0?-1:1);G[2]=r/l*(z<0?-1:1);return l}G[0]=G[1]=G[2]=0;if(u>=v&&u>=w){G[0]=x<0?-1:1;return u}if(v>=w){G[1]=y<0?-1:1;return v}G[2]=z<0?-1:1;return w};
  if(f.k==='ball')return(x,y,z)=>{const u=x/a,v=y/b,w=z/c,k=sqrt(u*u+v*v+w*w);if(k<1e-6){G[0]=G[1]=0;G[2]=1;return-min(a,b,c)}const p=u/a,q=v/b,r=w/c,l=sqrt(p*p+q*q+r*r);G[0]=p/l;G[1]=q/l;G[2]=r/l;return k*(k-1)/l};
  if(f.k==='tube'){const h=o.hole||0,ri=rm*h,wall=rm-ri;if(!h)return(x,y,z)=>spin(x,y,a,b,box2(sqrt((x/a)**2+(y/b)**2)*rm,z,rm,c));const m=(rm+ri)/2,t=min(wall,c),bz=-c+t/2;return(x,y,z)=>{const q=sqrt((x/a)**2+(y/b)**2)*rm,d=box2(q-m,z,wall/2,c);if(!o.shut)return spin(x,y,a,b,d);const g0=G[0],g2=G[2],e=box2(q,z-bz,rm,t/2);if(d<e){G[0]=g0;G[2]=g2;return spin(x,y,a,b,d)}return spin(x,y,a,b,e)}}
  if(f.k==='cone'){const l=sqrt(rm*rm+4*c*c),nx=2*c/l,nz=rm/l;return(x,y,z)=>{const q=sqrt((x/a)**2+(y/b)**2)*rm,d=(q-rm)*nx+(z+c)*nz,e=-c-z;let s=((q-rm)*-nz+(z+c)*nx)/l;if(d<=0&&e<=0){if(d>e){G[0]=nx;G[2]=nz;return spin(x,y,a,b,d)}G[0]=0;G[2]=-1;return spin(x,y,a,b,e)}
      if(d>0&&s>=0&&s<=1){G[0]=nx;G[2]=nz;return spin(x,y,a,b,d)}if(s>1){const k=sqrt(q*q+(z-c)**2)||1;G[0]=q/k;G[2]=(z-c)/k;return spin(x,y,a,b,k)}if(q<=rm){G[0]=0;G[2]=-1;return spin(x,y,a,b,e)}const k=sqrt((q-rm)**2+(z+c)**2)||1;G[0]=(q-rm)/k;G[2]=(z+c)/k;return spin(x,y,a,b,k)}}
  if(f.k==='ring'){const h=o.hole??.4,R=rm*(1+h)/2,w=max(rm*(1-h)/2,1e-3);return(x,y,z)=>{const q=sqrt((x/a)**2+(y/b)**2)*rm-R,u=q/w,v=z/c,k=sqrt(u*u+v*v);if(k<1e-6){G[0]=0;G[2]=1;return spin(x,y,a,b,-min(w,c))}const p=u/w,r=v/c,l=sqrt(p*p+r*r);G[0]=p/l;G[2]=r/l;return spin(x,y,a,b,k*(k-1)/l)}}
  return carved(f,s)}
// clay and the shapes of files: the distance is measured once on a grid, then read from it.
// Water.measure(form, size) gives {far(x, y, z): the distance to the surface, through(x, y): the heights where a vertical line crosses it}
const KEPT=new WeakMap;function carved(f,s){const big=max(...s),k=s.map(x=>Math.round(x/big*20)).join();let M=KEPT.get(f);if(!M)KEPT.set(f,M=new Map);let g=M.get(k);if(!g&&Water.measure){const n=28,z=s.map(x=>x/big),pad=.12,lo=z.map(x=>-x/2-pad),st=z.map(x=>(x+2*pad)/(n-1)),ask=Water.measure(f,z),d=new Float32Array(n*n*n);let o=0;for(let a=0;a<n;a++)for(let b=0;b<n;b++){const x=lo[0]+a*st[0],y=lo[1]+b*st[1],H=ask.through(x,y);let e=1/0;for(let c=0;c<n;c++){const w=lo[2]+c*st[2];let i=0;for(const h of H)if(h<w)i++;d[o++]=(e=ask.far(x,y,w,e+st[2]*1.01))*(i%2?-1:1)}}M.set(k,g={n,lo,st,d})}if(!g)return()=>1e9;
  const{n,lo,st,d}=g,ib=1/big,at=(x,y,z)=>{const u=(x-lo[0])/st[0],v=(y-lo[1])/st[1],w=(z-lo[2])/st[2],a=max(0,min(n-2,floor(u))),b=max(0,min(n-2,floor(v))),c=max(0,min(n-2,floor(w))),p=max(0,min(1,u-a)),q=max(0,min(1,v-b)),r=max(0,min(1,w-c)),o=(a*n+b)*n+c,N=n*n,m=(i)=>d[i]+(d[i+1]-d[i])*r,e=m(o),h=m(o+n),i=m(o+N),j=m(o+N+n);return(e+(h-e)*q)*(1-p)+(i+(j-i)*q)*p};
  return(x,y,z)=>{x*=ib;y*=ib;z*=ib;const u=max(lo[0]-x,0,x+lo[0]),v=max(lo[1]-y,0,y+lo[1]),w=max(lo[2]-z,0,z+lo[2]);if(u+v+w>.02)return 1e9;const e=at(x,y,z),h=.012,gx=at(x+h,y,z)-at(x-h,y,z),gy=at(x,y+h,z)-at(x,y-h,z),gz=at(x,y,z+h)-at(x,y,z-h),l=sqrt(gx*gx+gy*gy+gz*gz)||1;G[0]=gx/l;G[1]=gy/l;G[2]=gz/l;return e*big}}
/* ---------- a ball of liquid, and keeping one ---------- */
const sizeOf=(n,s)=>2*cbrt(3*n/(4*PI))*s,BALLS=new Map;
function fresh(n=2000){if(BALLS.has(n))return BALLS.get(n);const p=pool(n+400),a=cbrt(4),R=cbrt(n*3/(4*PI)),k=Math.ceil(R/a)+1;let m=0;for(let x=-k;x<k;x++)for(let y=-k;y<k;y++)for(let z=-k;z<k;z++)for(const o of[[0,0,0],[.5,.5,0],[.5,0,.5],[0,.5,.5]]){const q=[(x+o[0])*a,(y+o[1])*a,(z+o[2])*a];if(Math.hypot(...q)>R||m>=p.cap)continue;for(let d=0;d<3;d++)p.X[m*3+d]=q[d]+Math.sin(m*12.9+d*78.2)*.08;m++}
  p.n=m;p.s=1;p.TH.fill(.5);for(let i=0;i<50;i++){p.step(1/60);for(let j=0;j<m*3;j++)p.V[j]*=.9}const D=sizeOf(m,1),x=p.X.slice(0,m*3).map(v=>v/D),f={x,sd:1/D,c:null};BALLS.set(n,f);return f}
const b64=A=>{const B=new Uint8Array(A.buffer,A.byteOffset,A.byteLength);let s='';for(let i=0;i<B.length;i+=32768)s+=String.fromCharCode(...B.subarray(i,i+32768));return btoa(s)},un64=(s,K)=>new K(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer);
const pack=f=>{let k=1e-6;for(const v of f.x)k=max(k,abs(v));return{v:2,x:b64(Int16Array.from(f.x,v=>Math.round(v/k*32767))),k,sd:f.sd,...(f.c?{c:b64(f.c)}:{})}};
function unpack(o){if(o?.v!==2||typeof o.x!=='string'||!(o.k>0)||!(o.sd>0))return null;let q;try{q=un64(o.x,Int16Array)}catch{return null}const x=new Float32Array(q.length);if(!q.length||q.length%3)return null;for(let i=0;i<x.length;i++)x[i]=q[i]/32767*o.k;const c=o.c?un64(o.c,Uint8Array):null;return{x,sd:o.sd,c:c?.length===x.length?c:null}}
// the skin of a kept liquid, as a shape like any other, in parts of its size
const meshOf=(f,cell)=>{if(!cell&&f.mesh)return f.mesh;const m=skinner(cell)(f.x,f.x.length/3,f.sd,null),o={p:m.p.slice(0,m.nv*3),i:m.i.slice(0,m.ni),c:null,parts:[],clay:true,liquid:true};if(!cell)f.mesh=o;return o};
const lin=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4,srgb=x=>x<=.0031308?x*12.92:1.055*x**(1/2.4)-.055,logOf=x=>log(max(.015,lin(x/255))),back=x=>Math.round(255*max(0,min(1,srgb(exp(x)))));
/* ---------- all the liquids of a space together ---------- */
// colours are added as paints are: where two of them mix, each keeps out the light that it keeps out
function tank(cap=3200){const p=pool(cap),skin=skinner(),F=new Int8Array(cap),OFF=new Float32Array(cap*3),EX=new Float32Array(cap*3);let L=[],mix=false,calm=0,slow=0,still=false;
  const T={p,get list(){return L},get still(){return still},wake(){calm=slow=0;still=false},
    // list: [{id, p: centre, D: size, drops, hex, weight, thick}]
    load(list){let vol=0,w=0;for(const a of list){const z=a.drops.sd*a.D,n=a.drops.x.length/3;vol+=n*z**3;w+=n*z}const all=list.reduce((n,a)=>n+a.drops.x.length/3,0),s=max(cbrt(vol/(cap*.97)),all?w/all:.15);p.s=s;let m=0;L=[];
      list.forEach((a,k)=>{const d=a.drops,n=d.x.length/3,z=d.sd*a.D,same=abs(z/s-1)<.06&&all<=cap,want=same?n:max(12,Math.round(n*(z/s)**3)),hex=[1,3,5].map(i=>logOf(parseInt(a.hex.slice(i,i+2),16))),from=m;let h=7;const rnd=()=>(h=Math.imul(h^h>>>15,h|1),h^=h+Math.imul(h^h>>>7,h|61),((h^h>>>14)>>>0)/4294967296);
        for(let i=0;i<want&&m<cap;i++,m++){const j=same?i:want<=n?min(n-1,floor((i+rnd())*n/want)):i%n,o=!same&&i>=n?.5*z:0;for(let e=0;e<3;e++){p.X[m*3+e]=a.p[e]+d.x[j*3+e]*a.D+(o?(rnd()-.5)*2*o:0);p.V[m*3+e]=0;p.C[m*3+e]=d.c?logOf(d.c[j*3+e]):hex[e]}p.O[m]=k;p.TH[m]=a.thick||0;F[m]=0}
        L.push({id:a.id,from,n:m-from,D:a.D,weight:a.weight||0,thick:a.thick||0,hex:a.hex})});
      p.n=m;p.pairs();mix=new Set(list.map(a=>a.hex)).size>1||list.some(a=>a.drops.c);T.wake();return T},
    // what does not move its drops: colour, weight, how thick it is
    set(id,o){const k=L.findIndex(a=>a.id===id),a=L[k];if(!a)return;Object.assign(a,o);if(o.thick!=null)for(let i=0;i<p.n;i++)if(p.O[i]===k)p.TH[i]=o.thick;T.wake()},
    // env: {hands, bodies, floor, drag, acc: {id: arrow}}
    step(dt,env={}){const H=env.hands||[],B=env.bodies||[];if(H.length||B.some(b=>b.moved)||env.acc)T.wake();if(still)return false;const{X,V,O}=p,n=p.n,S=p.s;
      const force=(X,V,q)=>{const dr=exp(-q*(env.drag||0));for(let i=0;i<n;i++){const a=L[O[i]],g=env.acc?.[a.id],u=i*3;V[u+2]-=9.8*a.weight*q;if(g){V[u]+=g[0]*q;V[u+1]+=g[1]*q;V[u+2]+=g[2]*q}if(!a.weight){V[u]*=dr;V[u+1]*=dr;V[u+2]*=dr}}
        for(const h of H)hold(h,X,V,q)};
      const meet=(X,V,q,n,X0)=>{const r=.5*S;for(let i=0;i<n;i++){const u=i*3;if(env.floor&&X[u+2]<r){X[u+2]=r;const k=1-.03-.3*p.TH[i];X[u]=X0[u]+(X[u]-X0[u])*k;X[u+1]=X0[u+1]+(X[u+1]-X0[u+1])*k}
          for(const b of B){let x=X[u]-b.p[0],y=X[u+1]-b.p[1],z=X[u+2]-b.p[2];if(x*x+y*y+z*z>(b.far+r)**2)continue;const R=b.R,jx=X[u]-X0[u],jy=X[u+1]-X0[u+1],jz=X[u+2]-X0[u+2],fast=jx*jx+jy*jy+jz*jz>.16*S*S;
            for(let w=fast?0:1;w<2;w++){const c=w?0:.5,ax=x-jx*c,ay=y-jy*c,az=z-jz*c,lx=R[0][0]*ax+R[1][0]*ay+R[2][0]*az,ly=R[0][1]*ax+R[1][1]*ay+R[2][1]*az,lz=R[0][2]*ax+R[1][2]*ay+R[2][2]*az,d=b.at(lx,ly,lz);if(d>=r)continue;const gx=R[0][0]*G[0]+R[0][1]*G[1]+R[0][2]*G[2],gy=R[1][0]*G[0]+R[1][1]*G[1]+R[1][2]*G[2],gz=R[2][0]*G[0]+R[2][1]*G[1]+R[2][2]*G[2],e=min(r-d,.6*S);
              X[u]=b.p[0]+ax+gx*e;X[u+1]=b.p[1]+ay+gy*e;X[u+2]=b.p[2]+az+gz*e;
              // the solid takes with it a little of what touches it
              const bv=b.v,mx=bv[0]*q,my=bv[1]*q,mz=bv[2]*q,sx=X[u]-X0[u]-mx,sy=X[u+1]-X0[u+1]-my,sz=X[u+2]-X0[u+2]-mz,sn=sx*gx+sy*gy+sz*gz,k=.03+.3*p.TH[i];X[u]-=(sx-sn*gx)*k;X[u+1]-=(sy-sn*gy)*k;X[u+2]-=(sz-sn*gz)*k;x=X[u]-b.p[0];y=X[u+1]-b.p[1];z=X[u+2]-b.p[2];if(!w)break}}
          for(let e=0;e<3;e++){const v=X[u+e];if(!(v>-90&&v<90)){X[u+e]=v>0?90:v<0?-90:0;X0[u+e]=X[u+e]}}}};
      p.step(dt,{sub:env.sub||2,force,solid:meet,mix});let e=0;for(let i=0;i<n*3;i++)e+=V[i]*V[i];e=sqrt(e/max(1,n));slow=e<2.5*S&&!H.length?slow+1:0;if(slow>60){/* almost at rest: what still trembles dies out */const k=1-min(.12,(slow-60)*.001);for(let i=0;i<n*3;i++)V[i]*=k}calm=e<.35*S?calm+1:0;if(calm>50&&!H.length)still=true;return true},
    grab(h){const{X}=p,r2=h.r*h.r;for(let i=0;i<p.n;i++){const a=X[i*3]-h.p[0],b=X[i*3+1]-h.p[1],c=X[i*3+2]-h.p[2];if(!F[i]&&a*a+b*b+c*c<r2){F[i]=h.n;OFF[i*3]=a;OFF[i*3+1]=b;OFF[i*3+2]=c}}T.wake()},
    drop(h){for(let i=0;i<p.n;i++)if(F[i]===h.n)F[i]=0},
    skin(){let c=null;if(mix){for(let i=0;i<p.n*3;i++)EX[i]=p.C[i];c=EX}const m=skin(p.X,p.n,p.s,c);if(c)for(let i=0;i<m.nv*3;i++)m.c[i]=exp(m.c[i]);return m},
    // where each liquid is now
    state(id){const k=L.findIndex(a=>a.id===id);if(k<0)return null;const c=[0,0,0],v=[0,0,0],lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];let n=0;for(let i=0;i<p.n;i++)if(p.O[i]===k){n++;for(let d=0;d<3;d++){const x=p.X[i*3+d];c[d]+=x;v[d]+=p.V[i*3+d];if(x<lo[d])lo[d]=x;if(x>hi[d])hi[d]=x}}return{p:c.map(x=>x/n),v:v.map(x=>x/n),lo:lo.map(x=>x-.5*p.s),hi:hi.map(x=>x+.5*p.s),n}},
    shift(id,d,v){const k=L.findIndex(a=>a.id===id);for(let i=0;i<p.n;i++)if(p.O[i]===k)for(let e=0;e<3;e++){if(d)p.X[i*3+e]+=d[e];if(v)p.V[i*3+e]+=v[e]}T.wake()},
    // the drops of one liquid, to keep them
    take(id){const k=L.findIndex(a=>a.id===id),z=T.state(id);if(!z)return null;const D=sizeOf(z.n,p.s),x=new Float32Array(z.n*3),c=mix?new Uint8Array(z.n*3):null;let m=0;for(let i=0;i<p.n;i++)if(p.O[i]===k){for(let d=0;d<3;d++){x[m*3+d]=(p.X[i*3+d]-z.p[d])/D;if(c)c[m*3+d]=back(p.C[i*3+d])}m++}return{p:z.p,D,drops:{x,sd:p.s/D,c}}},
    // the liquid under a line from o along d: the nearest drop, and whose it is
    under(o,d,near){let b=null;for(let i=0;i<p.n;i++){const a=[p.X[i*3]-o[0],p.X[i*3+1]-o[1],p.X[i*3+2]-o[2]],t=a[0]*d[0]+a[1]*d[1]+a[2]*d[2];if(t<=0)continue;const q=sqrt(max(0,a[0]**2+a[1]**2+a[2]**2-t*t)),k=near(t);if(q<k&&(!b||t-.5*p.s<b.t))b={t:t-.5*p.s,i,q}}return b&&{t:b.t,id:L[p.O[b.i]].id,p:o.map((x,e)=>x+d[e]*b.t)}},
    // the space between a liquid and a solid
    gap(id,b){const k=L.findIndex(a=>a.id===id);let m=1e9;for(let i=0;i<p.n;i++){if(p.O[i]!==k)continue;const x=p.X[i*3]-b.p[0],y=p.X[i*3+1]-b.p[1],z=p.X[i*3+2]-b.p[2],R=b.R,d=b.at(R[0][0]*x+R[1][0]*y+R[2][0]*z,R[0][1]*x+R[1][1]*y+R[2][1]*z,R[0][2]*x+R[1][2]*y+R[2][2]*z);if(d<m)m=d}return max(0,m-.6*p.s)}};
  // what a hand does. h: {n: its number, k: what it does, p: where, v: its speed, r: its size, f: its strength, ax: the way you look}
  function hold(h,X,V,q){const n=p.n,r=h.r,[hx,hy,hz]=h.p,[vx,vy,vz]=h.v,f=h.f;
    if(h.k==='ball'){let R=0;for(const a of L)R+=(a.D/2)**3;R=cbrt(R)*.8;const a=1-exp(-q*(3+6*f));for(let i=0;i<n;i++){const u=i*3,x=hx-X[u],y=hy-X[u+1],z=hz-X[u+2],d=sqrt(x*x+y*y+z*z);if(d<R){V[u]+=(vx-V[u])*a*.5;V[u+1]+=(vy-V[u+1])*a*.5;V[u+2]+=(vz-V[u+2])*a*.5;continue}const w=min(4+10*f,(d-R)*5+1.2)/d;V[u]+=(x*w+vx-V[u])*a;V[u+1]+=(y*w+vy-V[u+1])*a;V[u+2]+=(z*w+vz-V[u+2])*a}return}
    if(h.k==='pull'){const a=1-exp(-q*22),R=r*2.4,g=14*f;for(let i=0;i<n;i++){const u=i*3;let x=hx-X[u],y=hy-X[u+1],z=hz-X[u+2];if(F[i]===h.n){const k=8+10*f;V[u]+=((x+OFF[u]*.8)*k+vx*.6-V[u])*a;V[u+1]+=((y+OFF[u+1]*.8)*k+vy*.6-V[u+1])*a;V[u+2]+=((z+OFF[u+2]*.8)*k+vz*.6-V[u+2])*a;continue}const d=sqrt(x*x+y*y+z*z);if(d>R||d<r*.3)continue;const w=g*(1-d/R)*q/d;V[u]+=x*w;V[u+1]+=y*w;V[u+2]+=z*w}return}
    if(h.k==='push'){const R=r*1.5,a=1-exp(-q*9);for(let i=0;i<n;i++){const u=i*3,x=X[u]-hx,y=X[u+1]-hy,z=X[u+2]-hz,d=sqrt(x*x+y*y+z*z)||1e-6;if(d>R)continue;const k=1-d/R,w=95*f*k*q/d;V[u]+=x*w+(vx-V[u])*a*k;V[u+1]+=y*w+(vy-V[u+1])*a*k;V[u+2]+=z*w+(vz-V[u+2])*a*k}return}
    // swirl: around the line you look along
    const[ax,ay,az]=h.ax,R=r*2.6,W=5+5*f,a=1-exp(-q*7);for(let i=0;i<n;i++){const u=i*3,x=X[u]-hx,y=X[u+1]-hy,z=X[u+2]-hz,d=sqrt(x*x+y*y+z*z);if(d>R)continue;const k=1-(d/R)**2,t=x*ax+y*ay+z*az,rx=x-t*ax,ry=y-t*ay,rz=z-t*az,w=W*k,cx=ay*rz-az*ry,cy=az*rx-ax*rz,cz=ax*ry-ay*rx;V[u]+=(cx*w+vx-V[u])*a*k-rx*w*w*q*.7-ax*t*9*k*q;V[u+1]+=(cy*w+vy-V[u+1])*a*k-ry*w*w*q*.7-ay*t*9*k*q;V[u+2]+=(cz*w+vz-V[u+2])*a*k-rz*w*w*q*.7-az*t*9*k*q}}
  return T}
// a solid as the liquid meets it. t: {f, p, s, R: its turn as three rows, hole, shut, v: its speed}
const body=t=>({at:shape(t.f,t.s,t),p:t.p,R:t.R,v:t.v||[0,0,0],far:Math.hypot(...t.s)/2,moved:!!t.moved});
// the twelve sides of a box: from corner, to corner, direction
const EDGE=[];for(let p=0;p<8;p++)for(const d of[1,2,4])if(!(p&d))EDGE.push(p,p|d,d);
return{pool,skinner,tank,body,shape,fresh,pack,unpack,meshOf,sizeOf,measure:null,P0}})();
if(typeof module==='object')module.exports=Water;
