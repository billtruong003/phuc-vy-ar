# Đo độ cháy của riêng cô dâu: render có và không có cô dâu rồi so khác biệt
import asyncio,base64,io,sys
import numpy as np
from PIL import Image
from drive import *; from photo import load
G='''()=>{__pv.render();return document.getElementById('gl').toDataURL('image/png')}'''
async def g(pg): d=await pg.evaluate(G); return Image.open(io.BytesIO(base64.b64decode(d.split(',')[1]))).convert('RGB')
async def main(tag):
    async with async_playwright() as p:
        b,pg=await boot(p); await pg.evaluate('__pv.S.auto=false;Object.defineProperty(window,"devicePixelRatio",{value:3})'); out=[]
        for f,l in [('test/astro.png','dao'),('test/astro.png','han'),('test/obama.jpg','dao'),('test/obama.jpg','tiec')]:
            await load(pg,f); await pg.wait_for_timeout(2200); await pg.evaluate(f'__pv.setLook("{l}")'); await pg.evaluate(RUN,[40,.05])
            A=await g(pg); await pg.evaluate('__pv.actors[1].root.visible=false'); B=await g(pg); await pg.evaluate('__pv.actors[1].root.visible=true')
            a=np.array(A).astype(int); m=np.abs(a-np.array(B)).sum(2)>40; lum=a[m]@np.array([.299,.587,.114]); print(tag,f.split('/')[-1],l,'chay >=248: %.1f%%  >=235: %.1f%%  trung vi %.0f  p10 %.0f'%((lum>=248).mean()*100,(lum>=235).mean()*100,np.median(lum),np.percentile(lum,10)))
            y,x=np.nonzero(m); c=A.crop((max(0,x.min()-10),max(0,y.min()-10),x.max()+10,y.max()+10)); c.thumbnail((470,620)); out.append(c)
        o=Image.new('RGB',(1900,630)); [o.paste(c,(k*475,0)) for k,c in enumerate(out)]; o.save(f'cache/burn_{tag}.png'); await b.close()
if __name__=='__main__': asyncio.run(main(sys.argv[1]))
