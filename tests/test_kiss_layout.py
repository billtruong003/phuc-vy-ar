import asyncio
from drive import *; from photo import load
async def main():
    async with async_playwright() as p:
        # do nhan ma tren nguoi mau: quay trai/phai 20 lan
        b,pg=await boot(p,390,844); await pg.evaluate('__pv.S.auto=false;__pv.S.tier=2;__pv.S.busy=true;__pv.startDemo();'); await pg.evaluate(RUN,[20,.033]); ok=0
        for i in range(20):
            s=1 if i%2 else -1; await pg.evaluate(f'__pv.bust.drag={s*30};__pv.bust.idle=-99'); await pg.evaluate(RUN,[60,.033])
            r=await pg.evaluate('__pv.actors.slice(0,2).map(a=>[a.def.id,a.where,a.pose])'); want='ma'+str(-s); ok+=any(x[1]==want and x[2]=='kiss' for x in r)
            await pg.evaluate('__pv.bust.drag=0;__pv.bust.idle=-99'); await pg.evaluate(RUN,[60,.033]); r=await pg.evaluate('__pv.actors.slice(0,2).every(a=>a.where=="vai"&&a.pose=="sit")'); ok+=r and 0
            if not r: print('chua ve cho',i)
        print('hun dung ma',ok,'/20'); await pg.evaluate('__pv.bust.drag=9;__pv.bust.idle=-99'); await pg.evaluate(RUN,[60,.033]); print('quay nhe 9 do co hun nham:',await pg.evaluate('__pv.actors.slice(0,2).some(a=>a.pose=="kiss")')); await b.close()
        for w,h in [(320,568),(844,390),(768,1024)]:
            b,pg=await boot(p,w,h); await pg.wait_for_timeout(1500); await pg.screenshot(path=f'cache/r{w}.png'); await pg.evaluate('__pv.S.busy=true;__pv.S.auto=false;__pv.startDemo()'); await pg.evaluate(RUN,[26,.05]); await pg.screenshot(path=f'cache/q{w}.png'); print(w,await pg.evaluate('document.documentElement.scrollWidth')); await b.close()
asyncio.run(main())
