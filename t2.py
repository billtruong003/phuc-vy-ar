import asyncio,time,base64,sys
from drive import *
async def load(pg,f):
    d=base64.b64encode(open(f,'rb').read()).decode()
    return await pg.evaluate('''async d=>{const b=await (await fetch('data:image/jpeg;base64,'+d)).blob(); const f=new File([b],'a.jpg',{type:'image/jpeg'}); __pv.S.busy=true; const t=performance.now(); await __pv.openFile(f); return [performance.now()-t,__pv.tracker.backend,document.getElementById('note').textContent]}''',d)
async def main():
    async with async_playwright() as p:
        b,pg=await boot(p)
        await pg.evaluate('__pv.S.auto=false')
        for f in sys.argv[1:]:
            n=f.split('/')[-1].split('.')[0]
            print(n,await load(pg,f)); await pg.wait_for_timeout(2500)
            await pg.evaluate(RUN,[30,.05]); print(await pg.evaluate('''JSON.stringify({n:__pv.faces.length,f:__pv.faces.map((f,i)=>({p:f.p.toArray().map(v=>+v.toFixed(1)),yaw:+(f.yaw||0).toFixed(0),s:+f.s.toFixed(2),sh:f.sh&&f.sh.map(s=>[...s.p.toArray().map(v=>+v.toFixed(0)),+s.v.toFixed(2)]),st:__pv.filter.stats[i]})),ms:__pv.tracker.ms,pm:__pv.tracker.poseMs,amb:__pv.filter.ambient,w:[__pv.filter.w,__pv.filter.h]})'''))
            await pg.screenshot(path=f'cache/p_{n}.png')
        await b.close()
if __name__=="__main__": asyncio.run(main())
