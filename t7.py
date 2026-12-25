import asyncio,sys
from drive import *; from t2 import load
async def main():
    async with async_playwright() as p:
        b,pg=await boot(p); await pg.wait_for_timeout(1500); await pg.screenshot(path='cache/k0.png'); await pg.evaluate('__pv.S.auto=false')
        await load(pg,'test/obama.jpg'); await pg.wait_for_timeout(2500); await pg.evaluate(RUN,[30,.05]); await pg.screenshot(path='cache/k1.png')
        await pg.click('[data-pose=ma]'); await pg.evaluate(RUN,[30,.05]); await pg.evaluate('__pv.S.finale=true'); await pg.evaluate(RUN,[8,.05]); await pg.screenshot(path='cache/k2.png'); await pg.evaluate('__pv.S.finale=false')
        await pg.click('[data-pose=doi]'); await pg.evaluate(RUN,[30,.05]); await pg.evaluate('__pv.S.finale=true'); await pg.evaluate(RUN,[8,.05]); await pg.screenshot(path='cache/k3.png'); await pg.evaluate('__pv.S.finale=false')
        await pg.click('[data-pose=vai]'); await pg.click('#crowd'); await pg.evaluate(RUN,[100,.05]); await pg.screenshot(path='cache/k4.png')
        print(await pg.evaluate('[__pv.filter.w,__pv.filter.h,__pv.filter.stats[0].side,__pv.R.info.render.triangles]')); await b.close()
if __name__=='__main__': asyncio.run(main())
