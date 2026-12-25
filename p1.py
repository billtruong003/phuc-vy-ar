import asyncio; from pose import run
P=['sit','kiss','hug','hang','climb','couple']
asyncio.run(run([('cache/a.png',[[k,False,p,0.5] for k in('groom','bride') for p in P],330,460,6),('cache/b.png',[[k,False,p,a,2.6,.78] for k in('groom','bride') for p,a in(('sit',.3),('kiss',.3),('kiss',1.4))],520,460,3)]))
