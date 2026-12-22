import ctypes as C
from clips import *
from PIL import Image,ImageFont,ImageDraw
dll=C.CDLL('./render.so')
n,pa,rest=skeleton()
inv=np.linalg.inv(rest)
def ptr(a):return C.c_void_p(a.ctypes.data)
class Mesh:
 def __init__(self,path='lod0.npz',tex='decoded.png'):
  model=np.load(path)
  self.pos,self.norm,self.uv,j,w,f=[model[k] for k in 'pos norm uv joints weights faces'.split()]
  self.tex=np.array(Image.open(tex).convert('RGB'))
  self.f=f.astype('i')
  self.bw=np.zeros((len(self.pos),len(n)),dtype='f')
  for k in range(4):np.add.at(self.bw,(np.arange(len(j)),j[:,k]),w[:,k])
  self.used=np.flatnonzero(self.bw.max(0)>0)
  self.bw=np.ascontiguousarray(self.bw[:,self.used])
 def pts(self,pose):
  mat=(self.bw@(pose@inv)[self.used,:3].reshape(-1,12)).reshape(-1,3,4)
  return (mat[:,:3,:3]@self.pos[:,:,None])[:,:,0]+mat[:,:3,3],(mat[:,:3,:3]@self.norm[:,:,None])[:,:,0]
 def render(self,pose,angle=0,el=.04,W=640,H=800,ctr=(0,0,52),span=116,ss=2,alpha=False,roll=0):
  W*=ss;H*=ss
  co,no=self.pts(pose)
  c,s=np.cos(angle),np.sin(angle);q,t=np.cos(el),np.sin(el)
  M=np.array([[-s,c,0],[-t*c,-t*s,q],[q*c,q*s,t]]).T
  if roll:M=M@Rotation.from_euler('z',roll).as_matrix()
  v=(co-ctr)@M*[H/span,-H/span,1]+[W/2,H/2,0]
  data=np.column_stack((v,no@M,self.uv)).astype('f')
  im=np.zeros((H,W,3),dtype='uint8') if alpha else bg(W,H,round(ctr[2]*q/span,3)).copy()
  depth=np.full((H,W),-999,dtype='f');mask=np.zeros((H,W),'uint8')
  dll.draw(W,H,ptr(im),ptr(depth),ptr(self.tex),ptr(data),ptr(self.f),len(self.f))
  dll.occlusion(W,H,ptr(im),ptr(depth),C.c_float(H/span),ptr(mask))
  image=Image.fromarray(im)
  if alpha:image.putalpha(Image.fromarray(mask))
  return image.resize((W//ss,H//ss),Image.Resampling.LANCZOS)
@lru_cache(4)
def bg(W,H,floor):
 y,x=np.ogrid[:H,:W]
 k=np.exp(-((y/H-.39)**2*3+(x/W-.5)**2*3))
 sh=np.exp(-((y-H*(.5+floor))**2/(H*.023)**2+(x/W-.5)**2*13))
 return np.clip(np.array([10,15,20])+k[:,:,None]*[52,63,69]-sh[:,:,None]*[27,31,33],0,255).astype('uint8')
@lru_cache(None)
def anim(name):
 if name=='rest':return [rest]
 if name.startswith('alt'):
  return model_space(local_frames(kv.load('optional/models/heroes_wip/drifter/clips/'+name[3:]+'.vnmclip_c')),pa)
 return sample(name)[1]
