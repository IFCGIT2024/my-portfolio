from kv import *
p=root/'drifter.vmdl_c'
m=load(p)
md=[unpack(d)[0] for t,d in blocks(p) if t=='MDAT']
if __name__=='__main__':
 for k,v in m.items():print(k,str(v)[:360])
 for k,v in md[0].items():print(k,str(v)[:400])
 print(m['m_modelSkeleton'].keys())
 print(load(p,'CTRL').keys())
