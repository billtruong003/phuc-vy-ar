import json,struct,numpy as np,sys
def load(f):
    b=open(f,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); bin=b[28+n:]
    def acc(i):
        a=j['accessors'][i]; bv=j['bufferViews'][a['bufferView']]; dt={5120:'i1',5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]; c={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
        o=bv.get('byteOffset',0)+a.get('byteOffset',0); st=bv.get('byteStride',0); s=np.dtype(dt).itemsize*c
        if st and st!=s: r=np.frombuffer(bin,dtype='u1',count=st*(a['count']-1)+s,offset=o); r=np.lib.stride_tricks.as_strided(r,(a['count'],s),(st,1)).copy().view(dt).reshape(-1,c)
        else: r=np.frombuffer(bin,dtype=dt,count=a['count']*c,offset=o).reshape(-1,c)
        return r.astype(float)/({5121:255,5123:65535}[a['componentType']]) if a.get('normalized') else r
    p=j['meshes'][0]['primitives'][0]; A={k:acc(v) for k,v in p['attributes'].items()}; A['I']=acc(p['indices']).reshape(-1,3).astype(int); A['J']=[j['nodes'][i]['name'] for i in j['skins'][0]['joints']]; return j,A
if __name__=='__main__':
  for f in ['chu-re-vest','co-dau-vay-cuoi']:
    j,A=load('models/'+f+'.glb'); P=A['POSITION']; u,inv=np.unique(np.round(P,5),axis=0,return_inverse=True); inv=inv.ravel(); I=inv[A['I']]
    import collections
    par=list(range(len(u)))
    def fd(x):
        while par[x]!=x: par[x]=par[par[x]]; x=par[x]
        return x
    for t in I:
        a=fd(t[0])
        for k in t[1:]: par[fd(k)]=a
    comp=collections.Counter(fd(i) for i in range(len(u))); print(f,'verts',len(P),'pos',len(u),'components',len(comp),sorted(comp.values())[-8:])
    e=collections.Counter(tuple(sorted((t[a],t[(a+1)%3]))) for t in I for a in range(3)); print(' boundary edges',sum(v==1 for v in e.values()),'nonmanifold',sum(v>2 for v in e.values()))
    nm=np.zeros_like(u); np.add.at(nm,inv,A['NORMAL']); l=np.linalg.norm(nm,axis=1)/np.bincount(inv); print(' normal split verts',(l<.98).sum())
    W=A['WEIGHTS_0'];Jn=A['JOINTS_0'].astype(int); tot=collections.Counter()
    for k in range(4):
        for a,b in zip(Jn[:,k],W[:,k]): tot[A['J'][a]]+=b
    print(' weights',{k.replace('mixamorig:',''):round(v) for k,v in tot.most_common(26)}); print(' weight sum',W.sum(1).min(),W.sum(1).max())
