import asyncio,sys,base64
from drive import *; from photo import load
JS='''()=>document.getElementById('gl').toDataURL('image/png')'''
async def grab(pg,path,box=None):
    d=await pg.evaluate('''()=>{__pv.render();return document.getElementById('gl').toDataURL('image/png')}'''); open(path,'wb').write(base64.b64decode(d.split(',')[1]))
async def main():
    async with async_playwright() as p:
        b,pg=await boot(p); await pg.evaluate('__pv.S.auto=false')
        for f in ['test/obama.jpg','test/astro.png','test/two_people.jpg']:
            n=f.split('/')[-1].split('.')[0]; await load(pg,f); await pg.wait_for_timeout(2500); await pg.evaluate(RUN,[30,.05])
            await pg.screenshot(path=f'cache/s_{n}_vai.png')
            for look,lv in [('goc',0),('goc',2),('dao',2),('han',2),('tiec',2),('goc',3)]:
                await pg.evaluate(f'__pv.setLook("{look}");__pv.setLevel({lv})'); await grab(pg,f'cache/g_{n}_{look}{lv}.png')
            await pg.evaluate('__pv.setLook("dao");__pv.setLevel(2)')
            await pg.click('[data-pose=ma]'); await pg.evaluate(RUN,[36,.05]); await pg.screenshot(path=f'cache/s_{n}_ma.png')
            await pg.click('[data-pose=doi]'); await pg.evaluate(RUN,[36,.05]); await pg.screenshot(path=f'cache/s_{n}_doi.png')
            await pg.click('[data-pose=vai]'); await pg.click('#crowd'); await pg.evaluate(RUN,[100,.05]); await pg.screenshot(path=f'cache/s_{n}_dong.png'); await pg.click('#crowd'); await pg.evaluate(RUN,[30,.05])
        await b.close()
if __name__=='__main__': asyncio.run(main())
