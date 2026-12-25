python3 t8.py 2>&1 | grep -E 'ERR |Error|THREE'
python3 t7.py 2>&1 | grep -E 'ERR |Error|THREE'
python3 -c "
from PIL import Image
g=[Image.open(f'cache/g{k}.png').convert('RGB') for k in (1,2,3,4)]
o=Image.new('RGB',(1900,1480))
w,h=g[0].size; o.paste(g[0].crop((int(w*.13),int(h*.22),int(w*.98),int(h*.60))).resize((950,int(950*.38*h/(.85*w)))),(0,0)); o.paste(g[1].crop((int(w*.13),int(h*.05),int(w*.98),int(h*.55))).resize((950,int(950*.5*h/(.85*w)))),(950,0))
w,h=g[2].size
for k in (2,3): o.paste(g[k].resize((int(770*w/h),770)),((k-2)*530,705))
for k,n in enumerate((0,4)): o.paste(Image.open(f'cache/k{n}.png').convert('RGB').resize((385,770)),(1065+k*395,705))
o.save('cache/c.png')"
