# Chụp lại toàn bộ ảnh trong docs/ (dùng người mẫu 3D trong app, không dùng mặt người thật).
# Muốn đúng font: chép @fontsource/{baloo-2,be-vietnam-pro,dancing-script} vào cache/fonts/. Thiếu thì dùng font hệ thống.
import asyncio,os,io,base64
from PIL import Image
from drive import *
F={'baloo-2':(600,700,800),'be-vietnam-pro':(400,500,600),'dancing-script':(700,)}
def css(): return '\n'.join(open(f'cache/fonts/{k}/{w}.css',encoding='utf8').read().replace('./files/',f'http://127.0.0.1:8123/cache/fonts/{k}/files/') for k,ws in F.items() for w in ws)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        async def page(q=''):
            ctx=await b.new_context(viewport={'width':390,'height':780},device_scale_factor=2); pg=await ctx.new_page(); pg.on('pageerror',lambda e:print('ERR',e))
            async def r(route): await route.fulfill(path='node_modules/'+route.request.url[len(SRC):].replace('three@0.187.0','three').replace('tasks-vision@0.10.32','tasks-vision'),content_type='text/javascript',headers={'Access-Control-Allow-Origin':'*'})
            await pg.route(SRC+'**',r)
            if os.path.isdir('cache/fonts'): await pg.route('https://fonts.g*/**',lambda x:x.fulfill(body=css(),content_type='text/css',headers={'Access-Control-Allow-Origin':'*'}))
            else: await pg.route('https://fonts.g*/**',lambda x:x.abort())
            await pg.goto('http://127.0.0.1:8123/site/index.html'+q); await pg.wait_for_function('window.__pv',timeout=60000); await pg.evaluate('__pv.S.auto=false;__pv.S.busy=true;document.fonts.ready'); return pg
        async def snap(pg,n,step=60): await pg.evaluate(RUN,[step,.05]); await pg.evaluate("document.getElementById('toast').hidden=true"); await pg.screenshot(path=f'cache/{n}.png')
        demo='__pv.startDemo();__pv.bust.drag=0;__pv.bust.idle=-99'
        pg=await page(); await snap(pg,'home',50)
        await pg.evaluate(demo); await snap(pg,'vai'); await pg.evaluate('__pv.bust.drag=-34;__pv.bust.idle=-99'); await snap(pg,'quay',44); await pg.evaluate('__pv.S.finale=true'); await snap(pg,'quay',14); await pg.evaluate('__pv.S.finale=false')
        await pg.evaluate("__pv.bust.drag=0;__pv.bust.idle=-99;document.querySelector('[data-pose=doi]').click()"); await pg.evaluate(RUN,[50,.05]); await pg.evaluate('__pv.S.finale=true'); await snap(pg,'doi',12); await pg.evaluate('__pv.S.finale=false')
        await pg.evaluate("document.querySelector('[data-pose=vai]').click();document.getElementById('crowd').click()"); await snap(pg,'caho',110)
        await pg.evaluate("document.getElementById('crowd').click();document.querySelector('[data-pose=ma]').click()"); await pg.evaluate(RUN,[60,.05]); await pg.evaluate('__pv.S.finale=true'); await pg.evaluate(RUN,[14,.05]); await pg.evaluate('__pv.finish(__pv.snapshot())'); await pg.wait_for_function('!document.getElementById("sheet").hidden'); await pg.wait_for_timeout(500); await pg.screenshot(path='cache/anh.png')
        await pg.evaluate("document.getElementById('sheet').hidden=true;__pv.S.finale=false;document.querySelector('[data-pose=vai]').click();document.getElementById('gear').click();document.getElementById('lab').scrollTop=0"); await pg.evaluate(RUN,[40,.05]); await pg.evaluate("document.getElementById('castA').scrollIntoView({block:'center'})"); await pg.screenshot(path='cache/lab.png')
        pg=await page('?b=gau'); await pg.evaluate(demo); await snap(pg,'gau1'); await pg.evaluate("document.querySelector('[data-pose=doi]').click()"); await pg.evaluate(RUN,[50,.05]); await pg.evaluate('__pv.S.finale=true'); await snap(pg,'gau2',12)
        await pg.evaluate("__pv.S.finale=false;document.querySelector('[data-pose=vai]').click()"); await pg.evaluate("fetch('/models/co-dau-vay-cuoi.glb').then(r=>r.blob()).then(d=>__pv.swap(0,new File([d],'co-dau-goc.glb')))"); await snap(pg,'gau3',60)
        await b.close()
    def row(out,names,h=900):
        ims=[Image.open(f'cache/{n}.png').convert('RGB') for n in names]; ims=[i.resize((round(i.width*h/i.height),h),Image.LANCZOS) for i in ims]; g=16
        o=Image.new('RGB',(sum(i.width for i in ims)+g*(len(ims)-1),h),'white'); x=0
        for i in ims: o.paste(i,(x,0)); x+=i.width+g
        o.save(f'docs/{out}.jpg',quality=88); print(out,o.size)
    row('man-hinh',['home','vai','quay','doi']); row('ca-ho-va-chup',['caho','anh','lab']); row('model-khac',['gau1','gau2','gau3'])
asyncio.run(main())
