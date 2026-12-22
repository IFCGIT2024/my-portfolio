from see import *
import numpy as np
opt=C.CDLL('./opt.so')
opt.meshopt_encodeVertexVersion(1);opt.meshopt_encodeIndexVersion(1)
def decode(d,n,size):
 out=C.create_string_buffer(n*size)
 fn=opt.meshopt_decodeVertexBuffer if size==28 else opt.meshopt_decodeIndexBuffer
 assert fn(out,n,size,d,len(d))==0
 return out.raw
def encode(v,idx=False):
 fn=opt.meshopt_encodeIndexBuffer if idx else opt.meshopt_encodeVertexBuffer
 n=len(v);size=2 if idx else 28
 a=C.create_string_buffer(n*size*3+1024)
 l=fn(a,len(a),v.astype('<u4').tobytes(),n) if idx else fn(a,len(a),v.tobytes(),n,28)
 assert l>0
 d=a.raw[:l];r=decode(d,n,size)
 if idx:
  b=np.frombuffer(r,'<u2').reshape(-1,3);a=v.reshape(-1,3)
  assert np.all(np.logical_or.reduce([(a==np.roll(b,i,axis=1)).all(1) for i in range(3)]))
 else:assert r==v.tobytes()
 return d
dt=np.dtype([('p','<3f'),('uv','<2e'),('n','<I'),('j','4B'),('w','4B')])
if __name__=='__main__':
 d=list(blocks(p))
 a=np.frombuffer(decode(d[0][1],29513,28),dt);f=np.frombuffer(decode(d[1][1],180585,2),'<u2').reshape(-1,3)
 print(a[:2]);v=a['p'][f]
 u=a['n'];x=((u>>12)&1023)/511.5-1;y=(u>>22)/511.5-1;z=1-abs(x)-abs(y)
 norm=np.stack([x+np.sign(x)*np.minimum(z,0),y+np.sign(y)*np.minimum(z,0),z],-1)
 print('winding',np.mean(np.sign((np.cross(v[:,1]-v[:,0],v[:,2]-v[:,0])*norm[f[:,0]]).sum(1))))
 print('offsets')
 print([struct.unpack_from('<4sII',p.read_bytes(),16+12*i)[1]%16 for i in range(15)])
