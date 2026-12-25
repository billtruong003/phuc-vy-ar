import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); pg=await b.new_page(viewport={'width':1600,'height':1200}); pg.on('pageerror',lambda e:print('ERR',e)); pg.on('console',lambda m:print(m.text[:300]) if m.type=='error' else None)
        await pg.goto('http://127.0.0.1:8123/pose.html'); await pg.wait_for_function('window.ready',timeout=60000)
        # kind,pose,t0,dt,angle,beat period,jump dx
        await pg.evaluate('strip([["groom","sit",0.4,0.25,.4,0],["bride","sit",6.6,0.25,.4,0],["groom","sit",12.8,0.25,.4,0],["groom","kiss",0,0.15,1.2,2.1],["bride","kiss",0,0.15,1.2,2.1],["groom","sit",0,0.067,.3,0,18],["groom","cheer",0,0.08,.4,0],["bride","climb",0,0.16,2.6,0]],10,190,230)')
        await pg.locator('canvas').screenshot(path='cache/a.png'); await b.close()
asyncio.run(main())
