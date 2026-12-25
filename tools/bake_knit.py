# Bake "đan len": tính hàng/mũi đan trên bề mặt 3D, gom mỗi mũi thành MỘT màu phẳng (pixelate theo mũi), alpha = độ cao sợi.
import numpy as np, sys, cv2
from scipy import ndimage as ndi
from PIL import Image
from gltf_load import load
S=2048; ROW,COL=.0158,.0186
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def lab(c): return cv2.cvtColor((np.clip(c,0,255)/255).astype(np.float32).reshape(-1,1,3),cv2.COLOR_RGB2LAB).reshape(-1,3)
def rgb(l): return cv2.cvtColor(l.astype(np.float32).reshape(-1,1,3),cv2.COLOR_LAB2RGB).reshape(-1,3)*255
def kmeans(X,k,seed=1):
    cv2.setRNGSeed(seed); i=np.random.RandomState(0).permutation(len(X))[:60000]; _,_,c=cv2.kmeans(X[i].astype(np.float32),k,None,(3,60,.1),4,cv2.KMEANS_PP_CENTERS); return c
for f,o,eyes in [('chu-re-vest','groom',[(328,508),(612,512)]),('co-dau-vay-cuoi','bride',[(296,325),(646,325)])]:
    j,A=load(f'models/{f}.glb'); P,U,I,N=A['POSITION'],A['TEXCOORD_0'],A['I'],A['NORMAL']; J=[n.replace('mixamorig:','') for n in A['J']]
    W=np.zeros((len(P),len(J))); np.add.at(W,(np.arange(len(P))[:,None],A['JOINTS_0'].astype(int)),A['WEIGHTS_0'])
    def grp(n):
        if n in('Head','Neck','HeadTop_End'): return 0
        s=0 if n.startswith('Left') else 1
        if 'Shoulder' in n or n in('Spine','Spine1','Spine2'): return 1
        if 'Arm' in n or 'Hand' in n: return 2+s
        if o=='bride': return 4
        if n=='Hips': return 1
        return (6+s) if ('Foot' in n or 'Toe' in n) else 4+s
    g=np.array([grp(n) for n in J]); GW=np.stack([W[:,g==k].sum(1) for k in range(8)],1); part=GW[I].sum(1).argmax(1)
    # vị trí khớp gốc từ inverse bind
    nodes={n['name'].replace('mixamorig:',''):i for i,n in enumerate(j['nodes']) if 'name' in n}; par={c:i for i,n in enumerate(j['nodes']) for c in n.get('children',[])}
    def world(i):
        n=j['nodes'][i]; q=n.get('rotation',[0,0,0,1]); x,y,z,w=q; R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])*np.array(n.get('scale',[1,1,1])); M=np.eye(4); M[:3,:3]=R; M[:3,3]=n.get('translation',[0,0,0]); return world(par[i])@M if i in par else M
    jp=lambda n: world(nodes[n])[:3,3]
    pos=np.full((S,S,3),np.nan,np.float32); nor=np.zeros((S,S,3),np.float32); pid=np.full((S,S),-1,np.int8)
    for t,tri in enumerate(I):
        uv=U[tri]*S; lo=np.clip(np.floor(uv.min(0)).astype(int)-2,0,S-1); hi=np.clip(np.ceil(uv.max(0)).astype(int)+2,0,S-1); X,Y=np.meshgrid(np.arange(lo[0],hi[0]+1)+.5,np.arange(lo[1],hi[1]+1)+.5); a,b,c=uv; d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if abs(d)<1e-9: continue
        w0=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/d; w1=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/d; w2=1-w0-w1; ins=(w0>=-1e-6)&(w1>=-1e-6)&(w2>=-1e-6)
        yy,xx=np.nonzero(ins); yy+=lo[1]; xx+=lo[0]; w=np.stack([w0[ins],w1[ins],w2[ins]],1); pos[yy,xx]=w@P[tri]; nor[yy,xx]=w@N[tri]; pid[yy,xx]=part[t]
    ok=pid>=0; C0=np.array(Image.open(f'cache/{f}_model_basecolor.png').convert('RGB').resize((S,S),Image.LANCZOS)).astype(np.float32)
    p=pos[ok]; q=pid[ok].astype(int); n=nor[ok]; c=C0[ok]; mx,mn=c.max(1),c.min(1)
    # --- vùng nỉ khâu (không đan): kính, mắt, ria, môi, khuyên tai
    fx=(-p[:,2]+.13)*3600; fy=(.90-p[:,1])*3600; front=(n[:,0]>-.2)&(p[:,0]>.03)&(q==0); feat=np.zeros(len(p),bool)
    if o=='groom':
        for cx,cy in eyes: feat|=(np.hypot(fx-cx,fy-cy)<152)&(q==0)&(p[:,0]>.075)
        feat|=front&(np.hypot((fx-466)/100,(fy-680)/28)<1); feat|=(q==1)&(n[:,0]>.15)&(p[:,1]>.47)&(p[:,1]<.70)&(np.abs(p[:,2])<.105)&(c[:,1]>74); feat|=(q==0)&(mx<58)&(p[:,1]<.80)&(p[:,1]>.70)&(np.abs(p[:,2])>.075)&(p[:,0]>-.02)
    else:
        pink=(c[:,0]-c[:,1]>82)&(c[:,1]>60)
        for k,(cx,cy) in enumerate(eyes): s=-1 if k==0 else 1; feat|=(np.hypot((fx-cx-s*8)/172,(fy-cy-8)/122)<1)&(q==0)&(p[:,0]>.055)&~pink
        feat|=(q==0)&(mx<95)&(p[:,1]>.77)&(p[:,1]<.85)&~pink; feat|=front&(np.hypot((fx-466)/80,(fy-505)/34)<1)
        feat|=(q==0)&(mn>205)&(p[:,1]<.80)&(np.abs(p[:,2])>.07)
    # --- tọa độ đan theo từng bộ phận
    row=np.zeros(len(p)); th=np.zeros(len(p)); rad=np.zeros(len(p)); key=q.copy()
    def cyl(m,a,b,k,ref=(1,0,0)):
        ax=(b-a)/np.linalg.norm(b-a); r=np.array(ref,float); e1=r-ax*(r@ax); e1/=np.linalg.norm(e1); e2=np.cross(ax,e1); v=p[m]-a; row[m]=v@ax; x,y=v@e1,v@e2; th[m]=np.arctan2(y,x); rad[m]=np.hypot(x,y); key[m]=k
    up=np.array([0,1.,0])
    hc=np.array([.0,.815,0.]) if o=='groom' else np.array([.005,.80,0.]); m=q==0; v=p[m]-hc; r=np.linalg.norm(v,axis=1); row[m]=-np.arccos(np.clip(v[:,1]/r,-1,1))*.155; th[m]=np.arctan2(v[:,2],v[:,0]); rad[m]=np.hypot(v[:,0],v[:,2])
    if o=='groom': m=(q==0)&(p[:,1]>.925); cc=np.median(p[m],0); cyl(m,np.array([cc[0],0,cc[2]]),np.array([cc[0],1,cc[2]]),9)
    tc=p[q==1].mean(0); cyl(q==1,np.array([tc[0],0,0]),np.array([tc[0],1,0]),1)
    for s,k in(('Left',2),('Right',3)): cyl(q==k,jp(s+'Arm'),jp(s+'Hand'),k)
    if o=='bride': cyl(q==4,np.array([0.,0,0]),up,4)
    else:
        for s,k in(('Left',4),('Right',5)): cyl(q==k,jp(s+'Foot'),jp(s+'UpLeg'),k)
        for k in(6,7): cc=p[q==k].mean(0); cyl(q==k,np.array([cc[0],0,cc[2]]),np.array([cc[0],1,cc[2]]),k)
    ri=np.floor(row/ROW).astype(int); fb=row/ROW-ri; ri-=ri.min(); fa=np.zeros(len(p)); ci=np.zeros(len(p),int); B=72
    rk=key*1000+ri; order=np.argsort(rk,kind='stable'); cuts=np.flatnonzero(np.diff(rk[order]))+1
    for ix in np.split(order,cuts):         # số mũi mỗi hàng theo chu vi thật của hàng đó
        t=(th[ix]+np.pi)/(2*np.pi)*B; bi=np.minimum(t.astype(int),B-1); cnt=np.bincount(bi,minlength=B); rr=np.bincount(bi,weights=rad[ix],minlength=B)/np.maximum(cnt,1); has=cnt>0
        rr=np.interp(np.arange(B),np.flatnonzero(has),rr[has],period=B); rr=ndi.gaussian_filter1d(rr,1.5,mode='wrap'); ds=np.sqrt((rr*2*np.pi/B)**2+np.diff(np.r_[rr,rr[0]])**2); cum=np.r_[0,np.cumsum(ds)]; nn=max(4,int(round(cum[-1]/COL))); u=np.interp(t,np.arange(B+1),cum/cum[-1])*nn; ci[ix]=np.minimum(u.astype(int),nn-1); fa[ix]=u-np.floor(u)
    # --- hình mũi đan chữ V
    a=np.abs(fa-.5); xc=.10+.27*fb; leg=np.clip(1-((a-xc)/.225)**2,0,1)**.5; puff=.62+.38*np.sin(np.pi*np.clip(fb*.92+.04,0,1)); ply=.92+.08*np.sin(2*np.pi*(fb*2.6+(a-xc)*7)); h=leg*puff*ply
    # --- pixelate: mỗi mũi một màu, rồi ép về bảng màu nhỏ
    L=lab(c); cell=(key.astype(np.int64)*1000+ri)*1000+ci; kn=~feat; uq,inv=np.unique(cell[kn],return_inverse=True); cnt=np.bincount(inv); mean=np.stack([np.bincount(inv,weights=L[kn][:,k])/cnt for k in range(3)],1)
    # màu trội trong mũi (không trộn hai màu): lấy texel gần trung bình có trọng số về phía đa số
    d=np.linalg.norm(L[kn]-mean[inv],axis=1); wt=np.exp(-(d/9)**2)+1e-3; ws=np.bincount(inv,weights=wt); mode=np.stack([np.bincount(inv,weights=wt*L[kn][:,k])/ws for k in range(3)],1)
    ck=np.zeros(len(uq),int); ck[inv]=key[kn]; ML,Ma,Mb=mode.T; ch=np.hypot(Ma,Mb); hx=lambda *h: lab(np.array([[int(x[k:k+2],16) for k in(0,2,4)] for x in h],float))
    # cuộn len: (sáng, đậm). Mỗi mũi chỉ thuộc một cuộn, đậm hay sáng theo nếp của model gốc
    YARN={'hair':hx('74503f','5f3f31'),'skin':hx('fcc6a4','f3b38f'),'suit':hx('8a2036','75182b'),'white':hx('fbf6ee','ece2da'),'shoe':hx('3a3735','2a2727')} if o=='groom' else {'hair':hx('fb8d82','ee6f66'),'skin':hx('fecdae','f6b997'),'white':hx('fbf7f0','ede4de')}
    if o=='groom':
        cls=np.where((ck==0)|(ck==9),np.where(ML<54,'hair','skin'),np.where(ck>=6,np.where(ck==9,'hair','shoe'),np.where(ML>58,np.where(ch<17,'white','skin'),'suit'))); cls[ck==9]='hair'
    else: cls=np.where(ck==0,np.where(Ma>Mb*1.02,'hair','skin'),np.where(ck==4,'white',np.where(ck==1,np.where((Mb>13)&(Ma>4),'skin','white'),'skin')))
    pl=np.zeros((len(uq),3))
    for k,y in YARN.items(): m=cls==k; q35=np.percentile(ML[m],32) if m.any() else 0; pl[m]=np.where((ML[m]>q35)[:,None],y[0],y[1]); print('  ',o,k,int(m.sum()),'mui')
    cu=np.stack([np.bincount(inv,weights=v[kn])/cnt for v in(fx,fy,p[:,0])],1); ck2=[(196,672),(744,672)] if o=='groom' else [(236,476),(700,476)]     # má hồng đan bằng len hồng
    for x0,y0 in ck2: m=(cls=='skin')&(ck==0)&(np.hypot((cu[:,0]-x0)/74,(cu[:,1]-y0)/52)<1)&(cu[:,2]>.02); pl[m]=hx('f9a392')[0]
    pl[:,0]+=(np.random.RandomState(3).rand(len(uq))-.5)*2.6
    out=np.zeros((len(p),4),np.float32); out[kn,:3]=rgb(pl[inv]); out[kn,3]=(.30+.70*h[kn])*255
    fl=L[feat]; fc=kmeans(fl,9); fb_=((fl[:,None]-fc[None])**2).sum(2).argmin(1); ft=fc[fb_]*.7+fl*.3; sk=(q[feat]==0)&(fl[:,0]>52)&(fl[:,2]>fl[:,1])&(np.hypot(fl[:,1],fl[:,2])>17); ft[sk]=ft[sk]*.25+YARN['skin'][0]*.75; out[feat,:3]=rgb(ft); out[feat,3]=0
    T=np.zeros((S,S,4),np.float32); T[ok]=out; idx=ndi.distance_transform_edt(~ok,return_distances=False,return_indices=True); T=T[idx[0],idx[1]]
    img=T.clip(0,255).astype(np.uint8); Image.fromarray(img,'RGBA').save(f'site/characters/{o}/knit.webp',quality=82,alpha_quality=70,method=5,exact=True); Image.fromarray(img,'RGBA').save(f'cache/{o}-knit.png')
    # mặt nạ vùng nỉ cho bước dựng lưới (đừng làm mượt mắt kính)
    F=np.zeros((S,S),np.uint8); F[ok]=feat*255; Image.fromarray(F).resize((1024,1024)).save(f'cache/{o}-feat.png')
