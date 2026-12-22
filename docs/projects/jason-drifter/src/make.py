from lod import lod
from codec import *
from quick_override import compress
import tex,clips,io,zlib
from PIL import Image
from collections import defaultdict
out=Path('mod/models/heroes_wip/drifter')
out.mkdir(exist_ok=True,parents=True)
def wrap(d,a,b):
 h=list(struct.unpack_from('<30I',d));assert not h[14]
 a=compress(a);b=compress(b);h[19]=len(a);h[21]=len(b);h[13]=len(a)+len(b)
 return struct.pack('<30I',*h)+a+b
def patch(d,verts,idx,lo,hi):
 old,loc,a,b=unpack(d)
 def put(key,value):
  buf,i,fmt=loc[('m_sceneObjects',0)+key];struct.pack_into('<'+fmt,buf,i,value)
 def get(key):
  buf,i,fmt=loc[('m_sceneObjects',0)+key];return struct.unpack_from('<'+fmt,buf,i)[0]
 if verts:
  put(('m_drawCalls',0,'m_material'),get(('m_drawCalls',1,'m_material')))
  put(('m_drawCalls',0,'m_nVertexCount'),verts)
  put(('m_drawCalls',0,'m_nIndexCount'),idx)
  for k in [1,2]:
   put(('m_drawCalls',k,'m_nStartIndex'),idx)
   put(('m_drawCalls',k,'m_nIndexCount'),3)
  for i in range(3):
   put(('m_vMinBounds',i),lo[i]);put(('m_vMaxBounds',i),hi[i])
 else:
  for k in range(4):put(('m_drawCalls',k,'m_nIndexCount'),3)
 new=wrap(d,a,b)
 test=unpack(new)[0]
 for key in old.keys()-{'m_sceneObjects'}:assert old[key]==test[key]
 if verts:assert test['m_sceneObjects'][0]['m_drawCalls'][0]['m_material'].endswith('drifter_lower_body.vmat')
 return new
def buffer(level=0):
 n=clips.skeleton()[0];model=lod(np.load('model.npz'),level)
 pos,norm,uv,j,w,f=[model[k] for k in 'pos norm uv joints weights faces'.split()]
 names=[x['m_boneName'] for x in md[0]['m_skeleton']['m_bones']]
 for i in np.unique(j):assert names.index(n[i])<256
 v=np.zeros(len(pos),dt);v['p']=pos;v['uv']=uv;v['j']=np.array([names.index(k) if k in names else 0 for k in n])[j]
 w=np.rint(w*255).astype(int);w[:,0]+=255-w.sum(1)
 assert w.min()>=0 and w.max()<=255;v['w']=w
 x=norm/abs(norm).sum(1)[:,None]
 neg=x[:,2]<0
 x[neg,:2]=(1-abs(x[neg,1::-1]))*np.where(x[neg,:2]<0,-1,1)
 u,y=np.rint((x[:,:2]+1)*511.5).astype('<u4').T;v['n']=(u<<12)|(y<<22)|1
 return v,f.ravel().astype('<u2')
def build():
 ctrl=load(p,'CTRL');d=list(blocks(p))
 for i,a in enumerate(ctrl['embedded_meshes']):
  vb=a['m_vertexBuffers'][0];ib=a['m_indexBuffers'][0]
  nv=vb['m_nElementCount'];nf=ib['m_nElementCount']
  vs=np.zeros(nv,dt);fs=np.zeros(nf,'<u2');vs['w'][:,0]=255
  body=i%3==0
  if body:
   v,f=buffer(i//3)
   assert np.all([r['m_boneName']==s['m_boneName'] for r,s in zip(md[i]['m_skeleton']['m_bones'],md[0]['m_skeleton']['m_bones'])])
   vs[:len(v)]=v;fs[:len(f)]=f
  for tag,num,buf in [('MVTX',vb['m_nBlockIndex'],encode(vs)),('MIDX',ib['m_nBlockIndex'],encode(fs,True))]:
   assert d[num][0]==tag;d[num]=(tag,buf)
  k=a['m_nDataBlock']
  d[k]=('MDAT',patch(d[k][1],len(v) if body else 0,len(f),v['p'].min(0)-2,v['p'].max(0)+2))
 dst=bytearray(p.read_bytes()[:16+12*len(d)])
 for i,(t,b) in enumerate(d):
  dst+=b'\0'*(-len(dst)%16)
  j=16+12*i;struct.pack_into('<4sII',dst,j,t.encode(),len(dst)-j-4,len(b))
  dst.extend(b)
 struct.pack_into('<I',dst,0,len(dst))
 path=out/p.name;path.write_bytes(dst)
 assert list(blocks(path))==d and load(path)==m and load(path,'CTRL')==ctrl
 print('verified 12 meshes',len(dst),'bytes')
 im=Image.open('atlas.png').convert('RGB')
 paths=tex.atlas(root/'materials',out/'materials',im)
 im2=tex.decode(paths[0]).convert('RGB')
 print('Atlas mean absolute difference',np.abs(np.array(im2,dtype=float)-np.array(im)).mean());im2.save('decoded.png')
def pack(folder,target):
 tree=defaultdict(lambda:defaultdict(list));data=bytearray();idx=bytearray()
 for q in sorted(Path(folder).rglob('*')):
  if q.is_file():tree[q.suffix[1:]][q.relative_to(folder).parent.as_posix()].append(q)
 def string(x=''):idx.extend(x.encode()+b'\0')
 for e in sorted(tree):
  string(e)
  for sub in sorted(tree[e]):
   string(sub)
   for q in tree[e][sub]:
    b=q.read_bytes();string(q.stem)
    data.extend(b'\0'*(-len(data)%16))
    idx.extend(struct.pack('<IHHIIH',zlib.crc32(b),0,32767,len(data),len(b),65535))
    data.extend(b)
   string()
  string()
 string()
 Path(target).write_bytes(struct.pack('<7I',0x55aa1234,2,len(idx),len(data),0,0,0)+idx+data)
 print(target,len(data))
if __name__=='__main__':
 build()
 pack('mod','Jason-Drifter-v04.vpk')
 pack('optional','Jason-Quick-Swing-v04.vpk')
 pack('stance','Jason-Movement-v04.vpk')
