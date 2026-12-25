# Vẽ mí nhắm lên đúng texel của mắt, xuất thành lớp phủ trong suốt để shader trộn vào khi chớp mắt / hun
import numpy as np; from PIL import Image
sm=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
for f,o,eyes in [('chu-re-vest','groom',[(328,508),(612,512)]),('co-dau-vay-cuoi','bride',[(296,325),(646,325)])]:
    z=np.load(f'cache/{f}.npz'); M,N=z['M'],z['N']; C=np.array(Image.open(f'cache/{f}_model_basecolor.png')).astype(float)
    X=(-M[...,2]+.13)*3600; Y=(.90-M[...,1])*3600; D=M[...,0]; front=(N[...,0]>.05)&~np.isnan(D); out=np.zeros((1024,1024,4)); 
    for k,(cx,cy) in enumerate(eyes):
        s=-1 if k==0 else 1      # phía ngoài của mặt
        g=front&(np.hypot(X-cx,Y-cy)<22); depth=np.median(D[g]); near=front&(D>depth-.03); dmax=.010 if o=='bride' else .012
        gx=np.where(np.isnan(X),1e4,X)-cx; gy=np.where(np.isnan(Y),1e4,Y)-cy
        # mặt phẳng cục bộ của mắt để không vẽ nhầm lên gọng kính
        q=near&(np.hypot(gx,gy)<60)&(np.abs(D-depth)<.02); A=np.c_[gx[q],gy[q],np.ones(q.sum())]; co=np.linalg.lstsq(A,D[q],rcond=None)[0]; pl=co[0]*gx+co[1]*gy+co[2]; surf=near&(np.abs(D-pl)<dmax)
        if o=='groom': a=1-sm(92,100,np.hypot(gx,gy)); base=np.array([250,240,228.]); arc=22-44*(1-(gx/58)**2)*1.0; half=58; w=9.5     # mắt cười ^ ^
        else: a=1-sm(.88,1.0,np.hypot(gx/118,gy/ (92))); base=None; arc=-6+40*(1-(gx/84)**2); half=84; w=7.5
        if base is None:
            r=front&(np.abs(gx)<60)&(np.abs(gy-150)<25)&(np.abs(D-depth)<.05); base=np.array([252,211,178.])
        slope=np.abs((88 if o=='groom' else 80)*gx/half**2); dist=np.abs(gy-arc)/np.sqrt(1+slope**2); taper=1-.55*np.clip(np.abs(gx)/half,0,1)**2
        line=(1-sm(w*taper*.5,w*taper*.5+5,dist*.62))*(np.abs(gx)<=half)
        if o=='bride':
            for u,l in((60,26),(76,30),(44,20)):      # lông mi đuôi mắt
                px=s*u; py=-6+40*(1-(u/84)**2); ex,ey=px+s*l*.75,py+l*.62; vx,vy=ex-px,ey-py; t=np.clip(((gx-px)*vx+(gy-py)*vy)/(vx*vx+vy*vy),0,1); line=np.maximum(line,1-sm(2.2,6,np.hypot(gx-px-t*vx,gy-py-t*vy)+t*2))
        shade=1-.10*(sm(-80,-10,-np.abs(gy+30))) if o=='bride' else 1
        col=base[None,None]*(shade[...,None] if o=='bride' else 1); ink=np.array([42,24,22.]) if o=='groom' else np.array([62,30,28.]); col=col*(1-line[...,None])+ink*line[...,None]
        a=a*surf; m=a>0; out[m,:3]=col[m]; out[m,3]=np.maximum(out[m,3],a[m]); print(o,k,'texel',m.sum(),'nen',base.round())
    bg=out[...,3]==0; out[bg,:3]=base; out[...,3]*=255; Image.fromarray(out.clip(0,255).astype(np.uint8),'RGBA').save(f'site/characters/{o}/lids.webp',quality=90,exact=True)
