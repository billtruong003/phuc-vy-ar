import asyncio,os
from drive import *; import drive
from photo import load; from looks_sheet import grab
async def main():
    async with async_playwright() as p:
        b,pg=await boot(p); await pg.evaluate('__pv.S.auto=false')
        await pg.wait_for_timeout(1200); await pg.screenshot(path='cache/home.png'); await load(pg,'test/warm.jpg'); await pg.wait_for_timeout(2500); await pg.evaluate(RUN,[30,.05])
        for k,(l,v) in enumerate([('goc',0),('dao',2),('tiec',2)]): await pg.evaluate(f'__pv.setLook("{l}");__pv.setLevel({v})'); await grab(pg,f'cache/w{k}.png')
        await pg.evaluate('__pv.setLook("dao"); __pv.startDemo(); __pv.bust.idle=0;'); await pg.evaluate(RUN,[26,.05]); await pg.screenshot(path='cache/d1.png')
        await pg.evaluate('__pv.bust.drag=-34;__pv.bust.idle=-99'); await pg.click('#crowd'); await pg.evaluate(RUN,[90,.05]); await pg.screenshot(path='cache/d2.png'); await b.close()
        # camera gia lap, ti le may tinh
        b=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture='+os.path.abspath('test/cam.mjpeg')])
        ctx=await b.new_context(viewport={'width':1200,'height':800},permissions=['camera']); pg=await ctx.new_page()
        pg.on('console',lambda m:print('LOG',m.text[:200]) if m.type=='error' else None); pg.on('pageerror',lambda e:print('ERR',e))
        async def r(route):
            u=route.request.url; await route.fulfill(path='node_modules/'+u[len(SRC):].replace('three@0.187.0','three').replace('tasks-vision@0.10.32','tasks-vision'),content_type='text/javascript',headers={'Access-Control-Allow-Origin':'*'})
        await pg.route(SRC+'**',r); await pg.route('https://fonts.g*/**',lambda x:x.abort())
        await pg.goto('http://127.0.0.1:8123/site/index.html'); await pg.wait_for_function('window.__pv'); await pg.evaluate('__pv.S.auto=false;__pv.S.tier=2'); await pg.wait_for_timeout(800); await pg.screenshot(path='cache/dh.png')
        await pg.click('#cam'); await pg.wait_for_function('__pv.S.mode=="live"',timeout=60000)
        out=[]
        for i in range(9): await pg.wait_for_timeout(2500); out.append(await pg.evaluate('[__pv.faces.length, Math.round(__pv.faces[0]?.yaw||0), __pv.faces[0]?.side, __pv.actors.map(a=>a.where+":"+a.pose).join(), JSON.stringify(__pv.faces[0]?.hits)]'))
        print(out); await pg.screenshot(path='cache/live.png')
        await pg.click('#shot'); await pg.wait_for_function('!document.getElementById("sheet").hidden',timeout=60000); await pg.wait_for_timeout(500); await pg.screenshot(path='cache/live2.png')
        await pg.click('#save'); await pg.wait_for_timeout(600); print('save msg:',await pg.inner_text('#savemsg')); await b.close()
asyncio.run(main())
