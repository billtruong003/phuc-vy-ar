# Bake AO: bắn tia từ từng texel trên lưới gốc (còn nguyên nếp váy), nhân thêm bóng nếp lấy từ texture gốc
import numpy as np, trimesh, cv2
from scipy import ndimage as ndi
from PIL import Image
from gltf_load import load
S=1024; RAYS=128; MAXD=.26
for f,o in [('chu-re-vest','groom'),('co-dau-vay-cuoi','bride')]:
    j,A=load(f'models/{f}.glb'); P,U,I,N=A['POSITION'].astype(float),A['TEXCOORD_0'],A['I'],A['NORMAL'].astype(float); J=[n.replace('mixamorig:','') for n in A['J']]
    pos=np.zeros((S,S,3)); nor=np.zeros((S,S,3)); ok=np.zeros((S,S),bool); low=np.zeros((S,S),np.float32); W=np.zeros(len(P)); leg=[k for k,n in enumerate(J) if any(q in n for q in('Leg','Foot','Toe','Hips','Spine'))]
    for k in range(4): W+=np.where(np.isin(A['JOINTS_0'][:,k].astype(int),leg),A['WEIGHTS_0'][:,k],0)
    for tri in I:
        uv=U[tri]*S; lo=np.clip(np.floor(uv.min(0)).astype(int)-1,0,S-1); hi=np.clip(np.ceil(uv.max(0)).astype(int)+1,0,S-1); X,Y=np.meshgrid(np.arange(lo[0],hi[0]+1)+.5,np.arange(lo[1],hi[1]+1)+.5); a,b,c=uv; d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if abs(d)<1e-9: continue
        w0=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/d; w1=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/d; w2=1-w0-w1; m=(w0>=-1e-6)&(w1>=-1e-6)&(w2>=-1e-6); yy,xx=np.nonzero(m); yy+=lo[1]; xx+=lo[0]; w=np.stack([w0[m],w1[m],w2[m]],1); pos[yy,xx]=w@P[tri]; nor[yy,xx]=w@N[tri]; low[yy,xx]=w@W[tri]; ok[yy,xx]=True
    p=pos[ok]; n=nor[ok]; n/=np.linalg.norm(n,axis=1,keepdims=True); mesh=trimesh.Trimesh(P,I,process=False); ray=trimesh.ray.ray_pyembree.RayMeshIntersector(mesh)
    t=np.where(np.abs(n[:,[0]])>.9,[[0,1.,0]],[[1.,0,0]]); t=np.cross(n,t); t/=np.linalg.norm(t,axis=1,keepdims=True); b=np.cross(n,t); occ=np.zeros(len(p)); g=(1+5**.5)/2
    for r in range(RAYS):
        u=(r+.5)/RAYS; ph=2*np.pi*((r/g)%1)+np.random.RandomState(r).rand(len(p))*.8; s=np.sqrt(u); d=t*(s*np.cos(ph))[:,None]+b*(s*np.sin(ph))[:,None]+n*np.sqrt(1-u)
        og=p+n*.004; tr,ri,loc=ray.intersects_id(og,d,multiple_hits=False,return_locations=True); dist=np.linalg.norm(loc-og[ri],axis=1); occ[ri]+=np.clip(1-dist/MAXD,0,1)**.8
    ao=1-occ/RAYS; print(o,'texel',len(p),'AO p5/50/95',np.percentile(ao,[5,50,95]).round(2))
    L=cv2.cvtColor(np.array(Image.open(f'cache/{f}_model_basecolor.png').convert('RGB').resize((S,S),Image.LANCZOS)),cv2.COLOR_RGB2LAB)[...,0].astype(np.float32)/255
    idx=ndi.distance_transform_edt(~ok,return_distances=False,return_indices=True); L=cv2.bilateralFilter(L[idx[0],idx[1]],9,.12,5); l=L[ok]; cloth=np.clip((low[ok]-.5)*4,0,1)
    if o=='bride': w=cloth*(l>.55); fold=np.clip((l-.66)/(np.percentile(l[w>.5],88)-.66),0,1)**1.15; k=.42+.58*fold
    else: w=cloth*(l<.42)*(l>.08); q=np.percentile(l[w>.5],[8,85]); k=.62+.38*np.clip((l-q[0])/(q[1]-q[0]),0,1)
    ao=np.clip((ao-.12)/.80,0,1)**1.1*(1-w+w*k)
    T=np.ones((S,S),np.float32); T[ok]=ao; T=T[idx[0],idx[1]]; T=cv2.GaussianBlur(T,(0,0),1.1); Image.fromarray((T*255).clip(0,255).astype(np.uint8)).convert('RGB').save(f'site/characters/{o}/ao.webp',quality=84,method=5); print('   sau tron p5/50/95',np.percentile(T[ok],[5,50,95]).round(2))
