from pathlib import Path
import struct
root=Path('work/models/heroes_wip/drifter')
def blocks(p):
 d=Path(p).read_bytes()
 a,b,b1,c,n=struct.unpack_from('<IHHII',d)
 for i in range(n):
  j=8+c+12*i
  t,o,l=struct.unpack_from('<4sII',d,j)
  yield t.decode(),d[j+4+o:j+4+o+l]
if __name__=='__main__':
 for p in [*root.glob('*.vmdl_c'),*root.rglob('*.vnmskel_c'),root/'clips/melee_quick_1.vnmclip_c']:
  print(p)
  for t,d in blocks(p):print(t,len(d),d[:16],struct.unpack_from('<24I',d) if len(d)>96 and d[1:4]==b'3VK' else '')
import ctypes as C
lz=C.CDLL("liblz4.so.1")
def unpack(d):
 h=struct.unpack_from('<30I',d)
 assert d[:4]==b'\x053VK' and h[5]==1
 def decomp(c,n):
  out=C.create_string_buffer(n)
  assert lz.LZ4_decompress_safe(c,out,len(c),n)==n
  return bytearray(out.raw)
 pos=120+h[19]
 a=decomp(d[120:pos],h[18]);b=decomp(d[pos:pos+h[21]],h[20]);pos+=h[21]
 def lanes(counts,j=0):
  r={}
  for w,n in zip([1,2,4,8],counts):
   if n:j=(j+w-1)//w*w
   r[w]=j;j+=w*n
  return r,j
 x,_=lanes([h[7],h[16],h[8],h[9]])
 y,idx=lanes(h[22:26],4*h[27])
 def get(fmt,aux=False):
  w=struct.calcsize('<'+fmt);u,l=(a,x) if aux else (b,y)
  i=l[w];l[w]+=w;return struct.unpack_from('<'+fmt,u,i)[0]
 strs=[]
 for i in range(get('I',1)):
  end=a.index(0,x[1]);strs.append(a[x[1]:end].decode());x[1]=end+1
 strs.append('')
 sizes=iter(struct.unpack_from('<%dI'%h[27],b))
 blobs=[]
 if h[14]:
  s=idx+h[10];lens=struct.unpack_from('<%dI'%h[14],b,s);s+=4*h[14]+4
  out=C.create_string_buffer(h[15]);j=0
  for k in struct.unpack_from('<%dH'%(h[17]//2),b,s):
   n=lz.LZ4_decompress_safe_usingDict(d[pos:pos+k],C.byref(out,j),k,min(16384,h[15]-j),out,j)
   assert n>0;j+=n;pos+=k
  assert j==h[15]
  j=0
  for k in lens:blobs.append(out.raw[j:j+k]);j+=k
 blobs=iter(blobs)
 loc={}
 def typ():
  nonlocal idx
  t=b[idx];idx+=1+(t>>7)+((t>>6)&1);return t&63
 def val(t,aux=False,path=()):
  if t==9:
   o={}
   for i in range(next(sizes)):
    tt=typ();key=strs[get('i')];o[key]=val(tt,False,path+(key,))
   return o
  if t==8:return [val(typ(),False,path+(i,)) for i in range(get('I',aux))]
  if t in [10,24,25]:
   n=get('I' if t==10 else 'B',aux);tt=typ()
   return [val(tt,aux or t==25,path+(i,)) for i in range(n)]
  if t==7:return next(blobs)
  if t in [1,13,14,15,16,17,18,26,27]:return {1:None,13:True,14:False,15:0,16:1,17:0.,18:1.,26:0,27:1}[t]
  fmt={2:'?',3:'q',4:'Q',5:'d',6:'i',11:'i',12:'I',19:'f',20:'h',21:'H',22:'b',23:'B'}[t]
  loc[path]=(a if aux else b,(x if aux else y)[struct.calcsize(fmt)],fmt)
  z=get(fmt,aux);return strs[z] if t==6 else z
 obj=val(typ());return obj,loc,a,b
def load(path,block='DATA'):
 return unpack(next(d for t,d in blocks(path) if t==block))[0]
