import asyncio,sys,json
from playwright.async_api import async_playwright
SRC='https://cdn.jsdelivr.net/npm/'
async def boot(p,w=390,h=780):
    b=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=await b.new_page(viewport={'width':w,'height':h})
    pg.on('console',lambda m:print('LOG',m.type,m.text[:300]) if m.type in('error','warning') and 'GL Driver' not in m.text else None); pg.on('pageerror',lambda e:print('ERR',e))
    async def r(route):
        u=route.request.url
        path='node_modules/'+u[len(SRC):].replace('three@0.187.0','three').replace('tasks-vision@0.10.32','tasks-vision')
        await route.fulfill(path=path,content_type='text/javascript',headers={'Access-Control-Allow-Origin':'*'})
    await pg.route(SRC+'**',r); await pg.route('https://fonts.g*/**',lambda x:x.abort())
    await pg.goto('http://127.0.0.1:8123/site/index.html'); await pg.wait_for_function('window.__pv',timeout=60000)
    return b,pg
# chạy N bước mô phỏng không cần chờ rAF
RUN='''([n,dt])=>{const p=__pv;p.S.busy=true;for(let i=0;i<n;i++){p.S.nodraw=i<n-1;p.S.nt=(p.S.nt||performance.now())+dt*1000;p.step(dt,p.S.nt)}}'''
