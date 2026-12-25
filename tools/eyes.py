import numpy as np, sys
from PIL import Image
from gltf_load import load
def posmap(A,S=1024):
    P,U,I=A['POSITION'],A['TEXCOORD_0'],A['I']; N=A['NORMAL']; M=np.full((S,S,3),np.nan); NM=np.zeros((S,S,3))
    for t in I:
        uv=U[t]*S; lo=np.floor(uv.min(0)).astype(int)-1; hi=np.ceil(uv.max(0)).astype(int)+1; lo=np.clip(lo,0,S-1); hi=np.clip(hi,0,S-1)
        if P[t][:,1].max()<.6: continue
        X,Y=np.meshgrid(np.arange(lo[0],hi[0]+1)+.5,np.arange(lo[1],hi[1]+1)+.5); a,b,c=uv; d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if abs(d)<1e-9: continue
        w0=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/d; w1=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/d; w2=1-w0-w1; m=(w0>-.12)&(w1>-.12)&(w2>-.12)
        yy,xx=(Y[m]-.5).astype(int),(X[m]-.5).astype(int); inside=(w0[m]>=0)&(w1[m]>=0)&(w2[m]>=0); keep=inside|np.isnan(M[yy,xx,0]); W=np.stack([w0[m],w1[m],w2[m]],1)[keep]; M[yy[keep],xx[keep]]=W@P[t]; NM[yy[keep],xx[keep]]=W@N[t]
    return M,NM
if __name__=='__main__':
    ims=[]
    for f in ['chu-re-vest','co-dau-vay-cuoi']:
        j,A=load(f'models/{f}.glb'); M,NM=posmap(A); np.savez(f'cache/{f}.npz',M=M,N=NM); C=np.array(Image.open(f'cache/{f}_model_basecolor.png'))
        ok=~np.isnan(M[...,0])&(NM[...,0]>.1)&(M[...,0]>.02); p=M[ok]; c=C[ok]; R=3600; x=((-p[:,2]+.13)*R).astype(int); y=((.90-p[:,1])*R).astype(int); s=(x>=0)&(x<936)&(y>=0)&(y<792); o=np.argsort(p[s,0]); im=np.zeros((792,936,3),np.uint8)
        for dy in range(4):
            for dx in range(4): im[np.clip(y[s][o]+dy,0,791),np.clip(x[s][o]+dx,0,935)]=c[s][o]
        for k in range(0,936,72): im[:,k]=im[:,k]//2+[0,120,0]
        for k in range(0,792,72): im[k]=im[k]//2+[0,0,120]
        ims.append(Image.fromarray(im))
    o=Image.new('RGB',(1880,792)); o.paste(ims[0],(0,0)); o.paste(ims[1],(944,0)); o.save('cache/a.png')
