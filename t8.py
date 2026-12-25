import asyncio
from drive import *; import drive; from t2 import load; from t3 import grab
async def main():
    async with async_playwright() as p:
        b,pg=await boot(p); await pg.evaluate('__pv.S.auto=false;Object.defineProperty(window,"devicePixelRatio",{value:3})')
        await load(pg,'test/obama.jpg'); await pg.wait_for_timeout(2500); await pg.evaluate(RUN,[30,.05]); await grab(pg,'cache/g1.png')
        await pg.click('[data-pose=ma]'); await pg.evaluate(RUN,[30,.05]); await pg.evaluate('__pv.S.finale=true'); await pg.evaluate(RUN,[8,.05]); await grab(pg,'cache/g2.png'); await pg.evaluate('__pv.S.finale=false'); await pg.click('[data-pose=vai]')
        await pg.evaluate('__pv.startDemo(); __pv.bust.drag=0;__pv.bust.idle=-99'); await pg.evaluate(RUN,[30,.05]); await grab(pg,'cache/g3.png')
        await pg.evaluate('__pv.bust.drag=30;__pv.bust.idle=-99'); await pg.click('#crowd'); await pg.evaluate(RUN,[90,.05]); await grab(pg,'cache/g4.png'); print(await pg.evaluate('[__pv.filter.w,__pv.filter.h]')); await b.close()
asyncio.run(main())
