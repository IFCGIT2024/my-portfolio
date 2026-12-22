"""Generate lower-detail render levels while retaining the original skin weights and UV seams."""
from codec import *
def lod(model,level):
 keys='pos norm uv joints weights faces'.split()
 pos,norm,uv,j,w,f=[model[k] for k in keys]
 if not level:return dict(zip(keys,(pos,norm,uv,j,w,f)))
 # Skin-aware attribute metric. Each scalar records a joint's influence or a visible shading channel.
 skin=np.zeros((len(pos),26),dtype='f')
 for c in range(4):
  np.add.at(skin,(np.arange(len(pos)),j[:,c]),w[:,c])
 used=skin[:,skin.max(0)>0]
 attrs=np.ascontiguousarray(np.column_stack((norm,uv,used)),dtype='f')
 weights=np.array([.035]*3+[.17]*2+[.32]*used.shape[1],dtype='f')
 assert len(weights)<=32
 positions=np.ascontiguousarray(pos,'f')
 faces=np.ascontiguousarray(f.ravel(),'<u4')
 result=np.empty_like(faces)
 simplify=opt.meshopt_simplifyWithAttributes
 P=C.c_void_p;N=C.c_size_t
 simplify.argtypes=[P,P,N,P,N,N,P,N,P,N,P,N,C.c_float,C.c_uint,P]
 simplify.restype=N
 err=C.c_float()
 target=int(len(f)*[1,.70,.425,.245][level])
 for attempt in range(3):
  count=simplify(result.ctypes.data,faces.ctypes.data,len(faces),positions.ctypes.data,len(pos),12,attrs.ctypes.data,attrs.strides[0],weights.ctypes.data,len(weights),None,3*target,.95,8 if attempt>0 else 0,C.byref(err))
  ids,indices=np.unique(result[:count],return_inverse=True)
  if len(ids)<[29513,22383,10902,6998][level] and count<3*target*1.05:break
  target=int(target*.86)
 assert len(ids)<[29513,22383,10902,6998][level]
 out={k:model[k][ids] for k in keys[:-1]};out['faces']=indices.reshape(-1,3)
 return out
if __name__=='__main__':
 src=np.load('model.npz')
 for i in range(4):
  a=lod(src,i); print(i,len(a['pos']),len(a['faces']))
