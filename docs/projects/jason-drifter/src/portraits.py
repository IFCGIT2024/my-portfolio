"""Portrait resources rendered from the decoded model, preserving each original texture container."""
from view import *
from make import pack
import tex,io,struct
def layout(buf):
 sz,_,_,offset,count=struct.unpack_from('<IHHII',buf)
 for i in range(count):
  j=8+offset+i*12
  t,o,L=struct.unpack_from('<4sII',buf,j)
  if t==b'DATA':
   p=j+4+o
   ver,flags,*avg,w,h,depth,fmt,levels,_,extra,n=struct.unpack_from('<HH4fHHHBBIII',buf,p)
   assert ver==depth==1 and flags==8 and fmt==28 and n==1
   e=p+32+extra
   key,off,length=struct.unpack_from('<III',buf,e)
   assert key==1 and length==1024
   return sz,p,e+4+off,[(max(1,w>>k),max(1,h>>k)) for k in range(levels)]
def replace(src,dst,image):
 buf=src.read_bytes()
 size,p,thumb,dims=layout(buf)
 header=bytearray(buf[:size])
 tiny=image.resize((32,32),Image.Resampling.LANCZOS)
 stream=io.BytesIO();tiny.save(stream,format='DDS',pixel_format='DXT5')
 header[thumb:thumb+1024]=stream.getvalue()[128:]
 struct.pack_into('<4f',header,p+4,*(np.array(tiny).mean((0,1))/255.))
 for dim in dims[::-1]:
  small=image.resize(dim,Image.Resampling.LANCZOS)
  header.extend(small.tobytes('raw','BGRA'))
 assert len(header)==len(buf) and layout(header)==layout(buf)
 dst.write_bytes(header)
 w,h=dims[0];out=Image.frombytes('RGBA',(w,h),bytes(header[-w*h*4:]),'raw','BGRA')
 assert out.tobytes()==image.tobytes()
 return out
def draw_portraits():
 model=Mesh();idle=model_space(local_frames(kv.load('stance/models/heroes_wip/drifter/clips/out_of_combat_stand_idle.vnmclip_c')),pa)[0]
 dest=Path('portrait/panorama/images/heroes');dest.mkdir(exist_ok=True,parents=True)
 sheet=Image.new('RGB',(1000,380),'#30373b')
 for i,(key,angle,el,roll,span,sink,mul) in enumerate([
 ('card',-.46,.015,.025,31,4.5,(1.00,1.,1.)),
 ('card_critical',-.18,.23,-.115,32,5.4,(1.04,.73,.66)),
 ('card_gloat',-1.04,-.18,.135,30,4.45,(1.18,.92,.75)),
 ('vertical',-.53,.03,0,36,7.25,(1.,1.,1.)),
 ('sm',-.49,0,0,20,0,(1.13,1.12,1.09)),
 ('mm',-.48,0,0,19,0,(1.18,1.16,1.12))]):
  src=Path('work/panorama/images/heroes/drifter_'+key+'_psd.vtex_c')
  w,h=layout(src.read_bytes())[-1][0]
  ctr=idle[19,:3,3]+(idle[19]@inv[19])[:3,:3]@[3.5,0,1.55]-[0,0,sink]
  im=model.render(idle,angle,el,w,h,ctr,span,ss=4 if w>135 else 7,alpha=True,roll=roll)
  image=np.array(im)
  if key in ('sm','mm'):
   y,x=np.ogrid[:h,:w]
   image[((y/h-.51)/.49)**2+((x/w-.5)/.455)**2>1]=0
  image[:,:,:3]=np.clip(image[:,:,:3]*mul,0,255)
  im=Image.fromarray(image)
  out=replace(src,dest/src.name,im)
  if key=='sm':
   sm,=src.parent.glob('drifter_sm_psd_*.vtex_c')
   tex.replace(sm,dest/sm.name,im,packed_alpha=True)
   assert tex.decode(dest/sm.name).size==im.size
  sheet.paste(out,[(0,0),(280,0),(560,0),(860,0),(853,205),(893,329)][i],out)
 sheet.save('kit/Portraits.png')
 pack('portrait','Jason-Portraits-v04.vpk')
if __name__=='__main__':draw_portraits()
