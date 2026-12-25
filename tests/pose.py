import asyncio,sys,json
from playwright.async_api import async_playwright
async def run(jobs,d='site'):
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg=await b.new_page(viewport={'width':1600,'height':1200}); pg.on('console',lambda m:print(m.text[:400]) if m.type=='error' or 'THREE' in m.text else None); pg.on('pageerror',lambda e:print('ERR',e))
        await pg.goto(f'http://127.0.0.1:8123/tests/pose.html?d={d}'); await pg.wait_for_function('window.ready',timeout=60000)
        for path,cells,W,H,cols in jobs:
            await pg.evaluate('([a,b,c,d])=>go(a,b,c,d)',[cells,W,H,cols]); await pg.locator('canvas').screenshot(path=path)
        await b.close()
