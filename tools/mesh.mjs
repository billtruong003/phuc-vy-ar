// Chuẩn bị lưới v3 (thú bông): trọng số khớp mềm, nắn phồng tròn như nhồi bông, chia nhỏ lưới, giữ nguyên UV.
import {NodeIO} from '@gltf-transform/core'; import {KHRMeshQuantization} from '@gltf-transform/extensions'; import {prune,dedup,resample,quantize,weld} from '@gltf-transform/functions'; import sharp from 'sharp';
const src='models/', out='site/characters/';
const sm=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
for(const [f,o] of [['chu-re-vest','groom'],['co-dau-vay-cuoi','bride']]) for(const hi of [1,0]){
  const io=new NodeIO().registerExtensions([KHRMeshQuantization]); const d=await io.read(src+f+'.glb'), root=d.getRoot();
for(const t of root.listTextures()) t.dispose();
  const feat=await sharp(`cache/${o}-feat.png`).greyscale().raw().toBuffer();
  const p=root.listMeshes()[0].listPrimitives()[0], skin=root.listSkins()[0], names=skin.listJoints().map(j=>j.getName().replace(/^mixamorig:?/,'')), id=n=>names.indexOf(n);
  let P=[...p.getAttribute('POSITION').getArray()], N=[...p.getAttribute('NORMAL').getArray()], U=[...p.getAttribute('TEXCOORD_0').getArray()], I=[...p.getIndices().getArray()];
  const n0=P.length/3, el=[0,0,0,0], W=[]; for(let i=0;i<n0;i++){const w=new Float64Array(names.length), j=p.getAttribute('JOINTS_0').getElement(i,[]), v=p.getAttribute('WEIGHTS_0').getElement(i,[]); for(let k=0;k<4;k++) w[j[k]]+=v[k]; W.push(w);}
  // hàn theo vị trí để đường nối UV không bị rách
  const key=new Map(), rep=new Int32Array(n0); let m=0; const first=[]; for(let i=0;i<n0;i++){const k=[0,1,2].map(a=>Math.round(P[i*3+a]*1e5)).join(); if(!key.has(k)){key.set(k,m++);first.push(i);} rep[i]=key.get(k);}
  const nb=Array.from({length:m},()=>new Set()); for(let t=0;t<I.length;t+=3) for(let a=0;a<3;a++){const x=rep[I[t+a]],y=rep[I[t+(a+1)%3]]; if(x!==y){nb[x].add(y);nb[y].add(x);}}
  let G=first.map(i=>Float64Array.from(W[i])); const Y=first.map(i=>P[i*3+1]), Z=first.map(i=>P[i*3+2]);
  // file gốc nhìn +x, bên trái của nhân vật là -z
  const wp=n=>{const M=skin.listJoints()[id(n)].getWorldMatrix(); return [M[12],M[13],M[14]]}; const hipY=wp('LeftUpLeg')[1], kneeY=wp('LeftLeg')[1], head=id('Head');
  if(hi) console.log(o,'hip',hipY.toFixed(3),'knee',kneeY.toFixed(3),'foot',wp('LeftFoot').map(v=>+v.toFixed(3)),'head',wp('Head').map(v=>+v.toFixed(3)));
  if(o==='bride'){ const legs=['UpLeg','Leg','Foot','ToeBase'].flatMap(n=>['Left'+n,'Right'+n]).map(id); const mark=G.map(w=>legs.reduce((s,k)=>s+w[k],0));
    G.forEach((w,i)=>{ if(mark[i]<.02&&!(Y[i]<hipY-.02)) return; if(w.some((v,k)=>v>.2&&/Arm|Hand/.test(names[k]))) return;
      const y=Y[i], L=.5-.5*Math.max(-1,Math.min(1,Z[i]/.17))*.62, up=1-sm(hipY-.10,hipY+.05,y), kn=1-sm(kneeY-.09,kneeY+.09,y), keep=w[id('Spine')]+w[id('Spine1')]; const nw=new Float64Array(names.length);
      nw[id('LeftUpLeg')]=up*(1-kn)*L; nw[id('RightUpLeg')]=up*(1-kn)*(1-L); nw[id('LeftLeg')]=up*kn*L; nw[id('RightLeg')]=up*kn*(1-L); nw[id('Hips')]=(1-up)*(1-Math.min(.9,keep)); nw[id('Spine')]=(1-up)*Math.min(.9,keep); G[i]=nw; }); }
  // làm mượt trọng số quanh khớp, đầu giữ cứng để mặt không méo
  const rounds=9; for(let r=0;r<rounds;r++){ const H=G.map((w,i)=>{ if(w[head]>.985||nb[i].size<3) return w; const a=new Float64Array(names.length); for(const j of nb[i]) for(let k=0;k<a.length;k++) a[k]+=G[j][k]; const q=new Float64Array(names.length); for(let k=0;k<a.length;k++) q[k]=w[k]*.45+a[k]/nb[i].size*.55; return q; }); G=H; }
  let Wn=Array.from({length:n0},(_,i)=>G[rep[i]]);
  // nắn dáng thú bông: làm tròn nếp vụn (trừ kính, mắt, ria), rồi phồng ra; tay và chân mập thêm
  const Fq=new Float64Array(m); for(let i=0;i<n0;i++){const u=Math.min(1023,Math.max(0,U[i*2]*1024|0)),v=Math.min(1023,Math.max(0,U[i*2+1]*1024|0)); if(feat[v*1024+u]>100) Fq[rep[i]]=1;}
  let F2=Fq.slice(); for(let r=0;r<2;r++){const T=F2.slice(); for(let i=0;i<m;i++) for(const j of nb[i]) T[i]=Math.max(T[i],F2[j]*.55); F2=T;}
  let Q=first.map(i=>[P[i*3],P[i*3+1],P[i*3+2]]); const step=l=>{Q=Q.map((q,i)=>{const k=nb[i].size; if(!k) return q; const a=[0,0,0]; for(const j of nb[i]) for(let c=0;c<3;c++) a[c]+=Q[j][c]; const w=l*(1-F2[i]); return q.map((v,c)=>v+(a[c]/k-v)*w)})}; for(let r=0;r<4;r++){step(.55);step(-.50);} step(.35);
  const nrm=()=>{const M=Q.map(()=>[0,0,0]); for(let t=0;t<I.length;t+=3){const [a,b,c]=[0,1,2].map(k=>rep[I[t+k]]),A=Q[a],B=Q[b],C=Q[c],u=B.map((v,k)=>v-A[k]),w=C.map((v,k)=>v-A[k]),n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]]; for(const x of [a,b,c]) for(let k=0;k<3;k++) M[x][k]+=n[k];} return M.map(v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)})};
  let NN=nrm(); const lim=G.map(w=>names.reduce((s,n,k)=>s+(/Hand/.test(n)?w[k]*1.5:/Arm/.test(n)?w[k]:/Leg|Foot|Toe/.test(n)&&o==='groom'?w[k]*.75:0),0)); Q=Q.map((q,i)=>q.map((v,c)=>v+NN[i][c]*(1-F2[i])*(.0035+.0085*Math.min(1.4,lim[i])))); NN=nrm();
  for(let i=0;i<n0;i++) for(let c=0;c<3;c++){P[i*3+c]=Q[rep[i]][c];N[i*3+c]=NN[rep[i]][c];}
  // pháp tuyến chung cho các đỉnh trùng vị trí
  const S=new Float64Array(m*3); for(let i=0;i<n0;i++) for(let a=0;a<3;a++) S[rep[i]*3+a]+=N[i*3+a]; for(let i=0;i<m;i++){const l=Math.hypot(S[i*3],S[i*3+1],S[i*3+2])||1; for(let a=0;a<3;a++) S[i*3+a]/=l;} for(let i=0;i<n0;i++) for(let a=0;a<3;a++) N[i*3+a]=S[rep[i]*3+a];
  if(hi){ const mid=new Map(), J=[]; const add=(a,b)=>{const k=a<b?a*1e6+b:b*1e6+a; if(mid.has(k)) return mid.get(k); const i=P.length/3, A=[0,1,2].map(q=>P[a*3+q]),B=[0,1,2].map(q=>P[b*3+q]),na=[0,1,2].map(q=>N[a*3+q]),nn=[0,1,2].map(q=>N[b*3+q]); const c=A.map((v,q)=>(v+B[q])/2);
      const pr=(o_,n_)=>{const h=c.reduce((s,v,q)=>s+(v-o_[q])*n_[q],0); return c.map((v,q)=>v-h*n_[q])}; const pa=pr(A,na),pb=pr(B,nn), cos=na.reduce((s,v,q)=>s+v*nn[q],0), al=.75*sm(.15,.6,cos); c.forEach((v,q)=>P.push(v+(((pa[q]+pb[q])/2)-v)*al)); const nv=na.map((v,q)=>v+nn[q]), l=Math.hypot(...nv)||1; nv.forEach(v=>N.push(v/l)); U.push((U[a*2]+U[b*2])/2,(U[a*2+1]+U[b*2+1])/2); const w=new Float64Array(names.length); for(let k=0;k<w.length;k++) w[k]=(Wn[a][k]+Wn[b][k])/2; Wn.push(w); mid.set(k,i); return i;};
    for(let t=0;t<I.length;t+=3){const [a,b,c]=[I[t],I[t+1],I[t+2]],x=add(a,b),y=add(b,c),z=add(c,a); J.push(a,x,z,x,b,y,z,y,c,x,y,z);} I=J; }
  const nV=P.length/3, JJ=new Uint8Array(nV*4), WW=new Float32Array(nV*4); Wn.forEach((w,i)=>{const t=[...w.keys()].sort((a,b)=>w[b]-w[a]).slice(0,4), s=t.reduce((q,k)=>q+w[k],0); t.forEach((k,q)=>{JJ[i*4+q]=w[k]>0?k:0;WW[i*4+q]=w[k]/s;});});
  const buf=root.listBuffers()[0], set=(n,t,a)=>p.setAttribute(n,d.createAccessor().setType(t).setArray(a).setBuffer(buf)); set('POSITION','VEC3',Float32Array.from(P));set('NORMAL','VEC3',Float32Array.from(N));set('TEXCOORD_0','VEC2',Float32Array.from(U));set('JOINTS_0','VEC4',JJ);set('WEIGHTS_0','VEC4',WW); p.setIndices(d.createAccessor().setType('SCALAR').setArray(nV>65535?Uint32Array.from(I):Uint16Array.from(I)).setBuffer(buf));
  root.listAnimations().forEach(a=>a.dispose());
  await d.transform(resample(),prune({keepAttributes:true}),dedup(),quantize({quantizePosition:16,quantizeNormal:10,quantizeTexcoord:14,quantizeWeight:16,pattern:/^(NORMAL|TEXCOORD|WEIGHTS)/})); await io.write(out+`${o}/${hi?'model':'lite'}.glb`,d); console.log(o,hi?'hi':'lo',I.length/3,'tris');
}
