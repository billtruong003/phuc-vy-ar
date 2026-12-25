# Nhân vật cắm được: đổi qua URL, qua menu, qua file .glb, và báo lỗi khi file không có xương
import asyncio,sys
from drive import *
ST='''()=>JSON.stringify({ten:document.querySelector('#title h1').textContent,o:document.getElementById('names').value,mains:__pv.actors.filter(a=>!a.crowd).map(a=>a.def.name+':'+a.where+':'+a.pose),dong:__pv.actors.filter(a=>a.crowd&&!a.gone).map(a=>a.def.name).join()})'''
async def main():
    async with async_playwright() as p:
        b,pg=await boot(p); await pg.evaluate('__pv.S.auto=false;__pv.S.busy=true;__pv.startDemo();__pv.bust.drag=0;__pv.bust.idle=-99'); await pg.evaluate(RUN,[40,.05]); print('goc   ',await pg.evaluate(ST))
        await pg.evaluate("document.getElementById('lab').hidden=false"); await pg.select_option('#castB','gau'); await pg.wait_for_function("__pv.cast.pair[1].name==='Gấu'"); await pg.evaluate(RUN,[60,.05]); print('menu  ',await pg.evaluate(ST)); await pg.evaluate("document.getElementById('lab').hidden=true"); await pg.screenshot(path='cache/doi1.png')
        await pg.evaluate("document.getElementById('castA').value='+';document.getElementById('castA').dispatchEvent(new Event('change'))")
        await pg.set_input_files('#glb','models/chu-re-vest.glb'); await pg.wait_for_function("__pv.cast.pair[0].name==='chu-re-vest'"); await pg.evaluate("document.getElementById('crowd').click()"); await pg.evaluate(RUN,[100,.05]); print('file  ',await pg.evaluate(ST)); await pg.screenshot(path='cache/doi2.png')
        if len(sys.argv)>1: await pg.set_input_files('#glb',sys.argv[1]); await pg.wait_for_timeout(800); print('hong  ',await pg.inner_text('#toast'),'| giu nguyen:',await pg.evaluate("__pv.cast.pair.map(d=>d.name).join()"))
        await pg.evaluate("document.querySelector('[data-pose=doi]').click();document.getElementById('crowd').click();__pv.S.finale=true"); await pg.evaluate(RUN,[60,.05]); print('doi   ',await pg.evaluate(ST)); await pg.screenshot(path='cache/doi3.png')
        await pg.goto('http://127.0.0.1:8123/site/index.html?a=gau&b=bride'); await pg.wait_for_function('window.__pv'); await pg.evaluate(RUN,[30,.05]); print('url   ',await pg.evaluate(ST)); await pg.screenshot(path='cache/doi4.png')
        await pg.goto('http://127.0.0.1:8123/site/index.html?a=../assets'); await pg.wait_for_timeout(2500); print('url xau',await pg.inner_text('#boot')); await b.close()
asyncio.run(main())
