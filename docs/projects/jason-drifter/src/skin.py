from clips import skeleton
from math import *
from PIL import Image,ImageDraw,ImageFilter
import numpy as np
rng=np.random.default_rng(13)
names,parents,rest=skeleton()
vec=lambda v:np.array(v,dtype=float)
def unit(v):return v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-12)
# Three controls are exposed to the local design study.
collar_rise,collar_flare,yoke_depth=globals().get('design',(.86,1.03,1.92))
def atlas():
 img=Image.new('RGB',(2048,2048))
 colors=['#574935','#39291f','#1f2229','#20242a','#251e19','#43342c','#100f12','#c3aa7d','#594937','#83755b','#8c979f','#484d52','#302520','#47382a','#35343c','#ad8652']
 y,x=np.mgrid[0:512,0:512]/511
 for i,c in enumerate(colors):
  tile=Image.new('RGB',(512,512),c)
  def noise(s):return np.array(Image.fromarray(rng.normal(size=(s,s)).astype('f')).resize((512,512),Image.Resampling.BICUBIC))
  grain=noise(5)*.11+noise(20)*.085+noise(56)*.05+noise(161)*.065+noise(512)*.053
  pix=np.array(tile,dtype=float)
  if i in (0,1,2,3,4,5,12,13,14,15,8):
   grunge=noise(8)+.49*noise(22)+.21*noise(70)
   fine=noise(240)
   grain=.092*grunge+.045*fine+.025*noise(512)
   if i in [0,1,13,8]:
    # oilskin, water streaks, worn twill and pockets of dark staining
    fleck=np.array(Image.fromarray(rng.normal(size=(17,102)).astype('f')).resize((512,512),Image.Resampling.BICUBIC))
    patina=.57*grunge+.32*fleck+.14*fine
    worn=np.clip(patina-.5,0,1.5)
    grain+=.035*fleck+.023*np.cos(x*825+y*824)
    grain-=np.clip(-patina-.35,0,2)*.26
    grain-=.17*y**1.5
    pix+=worn[...,None]*[23,25,19]
    pix-=np.clip(-patina-.7,0,1)[...,None]*[2,10,7]
   if i in [0,2,3,8]:
    # vertical relief, pressure folds, fade in valleys
    grain+=.11*np.sin(48*x+.9*noise(3)+.42*np.cos(y*17))
    for line,tilt,freq in [(.47,.044,21),(.55,.04,13),(.67,.065,23),(.84,.032,21)]:
     delta=y-line+tilt*np.sin(freq*x)+.017*noise(5)
     grain+=(.092*np.exp(-((delta+.012)/.013)**2)-.21*np.exp(-(delta/.014)**2))*np.clip(1+.7*grunge,0,1)
   if i in [0,8]:
    grain-=.48*(y**3.65)*(1+.45*fleck)
    grain+=np.maximum(0,patina+.25)*.7*np.exp(-((y-.952)/.014)**2)
    if i==0:grain-=.29*np.exp(-((y-.29)/.038)**2)
   if i==3:
    grain+=.12*np.maximum(0,noise(4))
    pix+=np.maximum(0,y-.7)[...,None]*[18,11,4]
   if i==4:
    grain+=.45*np.exp(-((y-.66)/.085)**2)*np.clip(1+grunge,0,1)
   for k in ({0:[.04,.19,.38,.62,.81,.96],3:[.25,.75],8:[.21,.76],13:[.07,.92],2:[.495]}.get(i,[])):
    grain+=.16*np.exp(-((x-k+.006)/.005)**2)-.34*np.exp(-((x-k)/.004)**2)
    grain+=.44*(abs(x-k-.008)<.0019)*(np.sin(y*248)>-.48)
  if i==7:
   grain*=.61
   grain-=.45*(2*x-1)**4+.26*(2*y-1)**4
   pix[:]=[221,195,145]
   for sign in [-1,1]:
    a=(x-.5)*2*sign;b=1-2*y
    rad=np.hypot((a-.395)/.205,(b-.163)/.14)
    grain-=.52*np.exp(-((rad-.95)/.49)**2)
    grain+=.2*np.exp(-((rad-1.48)/.19)**2)
    grain-=.28*np.exp(-((a-.185)/.066)**2-((b+.12)/.23)**2)
   grain-=.66*np.maximum(0,noise(64)-1.3)
  if i==10:grain=.055*noise(13)+.04*noise(512)+.45*x+.23*np.sin(y*13)-.3
  tile=Image.fromarray(np.clip(pix*(1+grain[...,None]),0,255).astype('uint8'))
  d=ImageDraw.Draw(tile)
  if i==7:
   def P(u,v):return ((1+u)*255.5,(1-v)*255.5)
   def oval(u,v,r,s,c):
    d.ellipse([P(u-r,v+s),P(u+r,v-s)],fill=c)
   def poly(a,c):d.polygon([P(*p) for p in a],c)
   for h in [-1,1]:
    for a,b in [(.14,.72),(.135,.55),(.36,.56),(.56,.64),(.61,.46),(.76,.33),(.79,-.10),(.76,-.24),(.67,-.36),(.50,-.54),(.32,-.48),(.12,-.43),(.195,-.658),(.09,-.816)]:
     oval(h*a,b-.006,.051,.043,'#eed5a5');oval(h*a,b,.045,.038,'#533927');oval(h*a,b+.004,.039,.032,'#140f0d')
    oval(h*.397,.166,.201,.132,'#5b4233');oval(h*.397,.16,.188,.122,'#0e0b09')
    oval(h*.108,-.24,.048,.034,'#2c1d16')
    poly([(h*.276,-.067),(h*.609,-.526),(h*.456,-.39)],'#87251a')
   poly([(-.43,.404),(.43,.404),(.0,.298)],'#8b281a')
   poly([(.26,.95),(.44,.88),(.23,.58)],'#6a2319')
   poly([(.31,.96),(.36,.91),(.23,.61)],'#211a14')
   for j in range(120):
    a,b=rng.uniform(-1,1,2);d.line([P(a,b),P(a+rng.normal()*.034,b+rng.normal()*.068)],fill=['#503a2b','#d3b686','#ffedc1'][j%3],width=1)
  img.paste(tile,(i%4*512,i//4*512))
 from facepaint import paint
 from patina import patina
 paint(img);patina(img)
 from revision import refine
 refine(img)
 img.save('atlas.png')
if __name__=='__main__':atlas()
vertices=[];tris=[]
def vert(p,b,m,u=.5,v=.5):
 if type(b)==str:b={b:1}
 links=[(names.index(k),w) for k,w in b.items() if w>0]
 j,w=zip(*links);j=(*j,*([0]*(4-len(j))));w=(*w,*([0]*(4-len(w))))
 vertices.append((p,((m%4+.018+.964*u)/4,(m//4+.018+.964*v)/4),j,w));return len(vertices)-1
def quad(a,b,c,d):tris.extend(((a,b,c),(a,c,d)))
def ring(rows,n,m,rough=0,gap=0,rag=0,shape=1):
 # ascending in local z
 start=len(vertices)
 for j,(x,y,z,rx,ry,b) in enumerate(rows):
  v=j/(len(rows)-1)
  for k in range(n+1):
   u=k/n;a=gap/2+(2*pi-gap)*u if gap else pi+2*pi*u
   ca,sa=cos(a),sin(a)
   w=1+rough*(.55*sin(5*a+v*2)+.45*cos(7*a-v*6)+.47*sin(3*a+v*29))
   zz=z+rough*4*sin(a*2+v*9)+(-rag*(.2+.8*sin(a*8+.5)**4) if not j else 0)
   X=x+rx*copysign(abs(ca)**shape,ca)*w
   Y=y+ry*copysign(abs(sa)**shape,sa)*w
   l=vert((X,Y,zz),b,m,u,1-v)
   if k and j:quad(l-n-2,l-n-1,l,l-1)
 if gap:
  for k in [0,n]:
   for j in range(len(rows)-1):
    a=start+k+j*(n+1);c=a+n+1
    def inner(i):
     p,uv,jj,ww=vertices[i]
     vertices.append(((p[0]-3.9,p[1]*.65,p[2]),uv,jj,ww));return len(vertices)-1
    q=[a,c,inner(c),inner(a)]
    quad(*(q if not k else q[::-1]))
 else:
  for j in [0,len(rows)-1]:
   center=vert(rows[j][:3],rows[j][-1],m)
   for k in range(n):
    a=start+j*(n+1)+k
    tris.append((center,a,a+1) if j else (center,a+1,a))
def ball(c,r,b,m,n=9,h=5):
 ring([(*vec(c)[:2],c[2]+sin(a)*r[2],r[0]*cos(a),r[1]*cos(a),b) for a in np.linspace(-1.49,1.49,h)],n,m)
def tube(pts,r,b,m,n=8):
 # lengths from base to end
 for j,p in enumerate(pts):
  z=unit(vec(pts[min(j+1,len(pts)-1)])-vec(pts[max(j-1,0)]))
  x=unit(np.cross([0,1,0] if abs(z[1])<.96 else [1,0,0],z));y=np.cross(z,x)
  for k in range(n+1):
   a=k*2*pi/n;rad=r[j] if type(r)==list else r
   l=vert(vec(p)+rad*(x*cos(a)+y*sin(a)),b[j] if type(b)==list else b,m,k/n,j/(len(pts)-1))
   if j and k:quad(l-n-2,l-n-1,l,l-1)
  if j in [0,len(pts)-1]:
   for i in range(1,n-1):tris.append((l-n,l-n+i,l-n+i+1) if j else (l-n,l-n+i+1,l-n+i))
def panel(pts,b,m):
 # front (+X) facing perimeter Y,Z CCW
 ids=[vert(p,b[i] if type(b)==list else b,m,u,v) for i,(p,(u,v)) in enumerate(zip(pts,[(0,1),(1,1),(1,0),(0,0)]))]
 quad(*ids)
def mix(a,b,f):return {a:1-f,b:f}
def body(z):
 q=['pelvis','spine_0','spine_1','spine_2','spine_3'];u=np.interp(z,[65,70,76,82,89],np.arange(5));i=min(int(u),3);return mix(q[i],q[i+1],u-i)
def trunk(rows,m,n=18,**kw):ring([(x,0,z,rx,ry,body(z)) for z,x,rx,ry in rows],n,m,**kw)
trunk([(55,.25,3.1,5.2),(58,.5,6.5,9.2),(61,0,7.2,10.4),(64,0,7.5,10.7),(69,0,6.4,9.7)],3)
trunk([(58,.6,7.5,10.1),(61,.6,7.6,10.3),(64,.7,8.2,10.3),(66,.4,8.25,10.4),(67,0,8.9,10.4),(69,0,8.45,10.4),(71,0,9.2,10.9),(74,-.3,8.7,11.3),(77,-.6,8.9,11.7),(81,-1.1,9.1,13.2),(84,-1.7,9.45,13.5),(88,-2.5,8.7,13.7),(90,-3,7,10),(93,-3.7,4.5,5.3)],2,n=24,rough=.052)
def strip(grid,m,flip=False,two=False):
 # grid rows follow the garment from hem to shoulder, columns follow circumference
 n=len(grid[0])
 for j,row in enumerate(grid):
  for i,(p,b) in enumerate(row):
   k=vert(p,b,m,i/(n-1),1-j/(len(grid)-1))
   if i*j:
    q=[k-n-1,k-n,k,k-1]
    quad(*(q[::-1] if flip else q))
    if two:quad(*(q if flip else q[::-1]))
def stitch(curve,mat=1,r=.13):
 pts,b=zip(*curve)
 tube(list(pts),r,list(b),mat,5)
# Fitted coat surface in a continuous coordinate system for armholes and seams.
coat_profiles=np.array([(53,.3,11.2,15.6,.52),(57,.1,11.3,15.1,.46),(61,0,11.,14.75,.39),(64,-.08,10.85,14.4,.405),(67,-.12,10.6,14.15,.37),(70,-.3,10.7,13.95,.38),(73,-.55,10.6,13.95,.42),(75,-.9,10.62,14,.4),(78,-1.35,11.15,14.6,.39),(82,-2.1,11.65,15.5,.415),(85,-2.55,11.65,16.2,.405),(88,-3.1,11.22,16.55,.405),(90,-3.7,9.85,15.2,.46),(92,-4,8.65,13.1,.49),(93,-4,7.24,9.7,.55),(94,-4.25,6.16,6.45,.65)])
def coat(u,z,d=0):
 x,rx,ry,start=[np.interp(z,coat_profiles[:,0],col) for col in coat_profiles.T[1:]]
 a=start+u*(2*pi-2*start)
 w=.3*sin(5*a+z*.17)+.19*cos(8*a-z*.12)+.24*sin(13*a+.22*z)+.55*sin(22*a-.1*z)*max(0,(65-z)/12)
 hem=(1.28*sin(3*a)+1.4*cos(11*a)+1.25*sin(24*a)+1.05*sin(a)-2.8*max(0,cos(15*a+.35))**8)*max(0,(57-z)/4)
 dz=.34*sin(2*a+z*.1)+.37*cos(3*a-z*.2)+hem
 p=vec([x+(rx+w+d)*copysign(abs(cos(a))**.845,cos(a)),(ry+w+d)*copysign(abs(sin(a))**.845,sin(a)),z+dz])
 b=body(z)
 if z<61:
  leg='leg_upper_L' if p[1]>0 else 'leg_upper_R'
  b=mix('pelvis',leg,.44*min(1,abs(p[1])/6)*min(1,(61-z)/7))
 return p,b
def arraygrid(us,zs,func):return [[func(u,z) for u in us] for z in zs]
U=np.linspace(0,1,83);Z=coat_profiles[:,0]
strip(arraygrid(U,Z,coat),0)
# Inner facing closes the coat at front, collar and hem
for side in [0,1]:
 def facing(t,z):
  p,b=coat(side,z)
  return p+vec([-4.9*t,(side*2-1)*2.1*t,0]),b
 strip(arraygrid([0,.14,1],Z,facing),1,side==1)
 stitch([coat(side,z,.13) for z in Z],13,.28)
strip([[(p*vec([.84,.87,1])+[0,0,1],b) for p,b in [coat(u,53) for u in U]],[coat(u,53) for u in U]],1,False)
strip(arraygrid(U,[53,57,61,64,67,70],lambda u,z:coat(u,z,-.65)),1,True)
strip([[coat(u,94) for u in U],[(p+vec([.2,-.36*p[1],-1]),b) for p,b in [coat(u,94) for u in U]]],1)
# Storm flap, back box pleat and worn piping
def yoke(u,t):
 base=80.25+2.25*abs((u-.5)*3.5)**1.5+.42*sin(u*24)
 # Worn storm shield with two shallow squared points, lowered at the back.
 j=abs(u-.5)/.29
 cut=np.interp(j,[0,.22,.34,.42,.76,1],[.88,1.,1.65,.2,-.55,-.18])
 base-=cut*yoke_depth
 return coat(u,base+(92.8-base)*t,.65+.87*(1-t)**3)
strip(arraygrid(np.linspace(.21,.79,37),[0,.055,.28,.55,.8,1],yoke),15)
stitch([yoke(u,0) for u in np.linspace(.21,.79,33)],1,.26)
stitch([yoke(u,.06) for u in np.linspace(.21,.79,33)],13,.14)
for side in [-1,1]:
 strip(arraygrid([.49,.50,.51],[54,57,61,64,67,70,73,75,78,81],lambda u,z:coat(u+.02*side,z,.19 if u==.50 else .04)),13)
# Folded collar
strip(arraygrid(np.linspace(0,1,35),[0,.15,.48,.8,1],lambda u,t:coat(u,89+4.8*t,1.15*cos(pi*.5*t)+.55)),1)
for s,side in [(1,'L'),(-1,'R')]:
 def limb(a):return a+'_'+side
 a,e,h,l,k,f=[limb(x) for x in ('arm_upper','arm_lower','hand','leg_upper','leg_lower','ankle')]
 def surface(u,z,d):return coat(u if s>0 else 1-u,z,d)
 def box_panel(us,zs,fn,m):strip(arraygrid(us,zs,fn),m,s<0)
 def pocket(t,m):
  u=.018+t*.096;z=57.5+9.25*m+t*.86
  d=.36+.86*sin(pi*t)**.45*sin(pi*m)**.6
  return surface(u,z,d)
 def flap(t,m):
  return surface(.015+t*.103,64.2+t*.86-.78*sin(t*pi)+m*(3.02+sin(t*pi)*.8),1.56-.95*m)
 box_panel(np.linspace(0,1,8),[0,.05,.33,.67,.95,1],pocket,13)
 box_panel(np.linspace(0,1,8),[0,.11,.76,1],flap,0)
 for t in [0,1]:stitch([pocket(t,y) for y in [0,.05,.33,.67,.95,1]],1,.16)
 stitch([flap(t,0) for t in np.linspace(0,1,8)],1,.23)
 stitch([pocket(t,0) for t in np.linspace(0,1,8)],1,.18)
 def lapel(t,z):
  width=np.interp(z,[75,83,87,88,92],[.003,.04,.086,.05,.063])
  return surface(width*t,z,.52+1.6*sin(pi*t)*(z-74)/19)
 box_panel(np.linspace(0,1,6),[75,78,82,85,87,88,90,92],lapel,13)
 stitch([lapel(1,z) for z in [75,78,82,85,87,88,90,92]],1,.2)
 def collar(t,z):return surface(t*(.14-z*.04),86+t*4+(8-4*t)*z,1.45+.95*sin(t*pi))
 box_panel(np.linspace(0,1,8),[0,.15,.55,1],collar,8)
 stitch([collar(t,0) for t in np.linspace(0,1,8)],1,.25)
 for p,b in [flap(.51,.5),*[surface(.009,z,.44) for z in [57,64,71,78,85]]]:
  ball(p,(.41,.42,.41),b,9,6,3)
 # Leg and boot
 rows=[(8,-6.8,11.9,5.3,5.3),(10,-6.2,11.6,5.95,5.7),(11,-5.7,11.6,5.9,5.9),(12.4,-5.6,11.5,5.55,5.3),(14,-5.4,11.4,6.1,6.1),(15,-5.3,11.4,6.15,6.05),(16.6,-5,11.1,5.32,5.45),(21,-4.2,10.9,5.42,5.34),(28,-2.9,10,5.7,5.68),(31,-1.4,9.4,5.37,5.45),(33,-.9,9,5.8,5.78),(34,-.83,8.9,5.68,5.78),(36,-.5,8.8,5.11,5.36),(38,-.2,8.5,5.51,5.86),(40,-.2,8.3,5.76,5.87),(47,.1,7.4,6.15,6.1),(53,.45,6.4,6.52,6.25),(59,.7,5.6,6.8,6.21),(64,.5,5.1,6.28,5.2),(67,.3,5.1,5,4.4)]
 def leg(z):return mix(f,k,np.clip((z-7)/7,0,1)) if z<15 else mix(k,l,np.clip((z-33)/9,0,1)) if z<56 else mix(l,'pelvis',np.clip((z-56)/12,0,1))
 def trouser(u,row):
  z,x,y,rx,ry=row;rad=2*pi*u+pi
  fold=.38*sin(5*rad+z*.14)+.24*cos(9*rad+z*.13)
  bend=(1.23*sin(rad+z*.21*s)+.56*sin(rad*2+.4*z))
  # Round the trouser cuff over the boot shaft and break up the parallel shin.
  if z<=16.6:
   rx+=.55;ry+=.55;y+=.86*(16.6-z)/8.6
  if 16<z<=40:
   fold+=.42*cos(3*rad+z*.32)*(.6+.4*cos(rad+s))
  p=vec([x+(rx+fold)*cos(rad),s*y+(ry+fold)*sin(rad),z+bend])
  return p,leg(z)
 strip(arraygrid(np.linspace(0,1,18),rows,trouser),3)
 ring([(-6.83,11.9*s,8.9,5.12,4.8,f),(-6.57,11.9*s,11,5.29,4.96,leg(11)),(-5.6,11.6*s,15,4.56,4.25,k)],13,3)
 for m,rows2 in [(6,[(.1,-2.9,13.6,8.7,4.6),(.5,-2.75,13.6,9.52,4.9),(1.85,-2.75,13.6,9.54,4.9),(2.35,-2.75,13.6,9.23,4.9)]),(4,[(2.25,-2.8,13.6,9.3,4.8),(3.1,-2.9,13.6,9.25,4.8),(4.8,-3,13.6,8.85,4.7),(5.9,-4.1,13.1,7.7,4.5),(7.9,-6.6,12.1,4.9,4.3),(10,-7,12,4.6,4.6),(12,-6.4,11.9,4.95,4.9)])]:
  ring([(x,y*s,z,rx*(.81 if z>=10 else 1),ry*(.78 if z>=10 else 1),f) for z,x,y,rx,ry in rows2],16,m,shape=.68)
 for z in [6.2,7.2,8.3]:
  x=3.2-(z-6.5)*2.01;tube([(x-1.35,12*s-2.5,z-.7),(x,12*s,z),(x-1.35,12*s+2.5,z-.7)],.25,f,5,5)
 # coat sleeves
 def arm(z):return mix(e,a,np.clip((z-71)/9,0,1)) if z<86 else mix(a,'spine_3',np.clip((z-86)/10,0,.72))
 rows=[(61.9,3.1,31.8,4.32),(63.6,2.7,30.9,5.05),(64.1,2.6,30,5.25),(65,2.3,29.8,6.1),(66,1.9,29.4,6.45),(67,1.6,28.3,5.85),(68,1.4,27.9,6.55),(70,.5,26.8,6.52),(72,-.3,25.1,6.15),(73.7,-.9,24,6.73),(74.6,-1.1,23,6.78),(75.6,-1.35,22.2,6.21),(77.4,-1.5,21.2,7.29),(80,-2,19.7,7.15),(84,-2.3,16.5,7.67),(87,-2.6,14.1,7.84),(90,-3,12.9,7.04),(92,-3.3,12,5.4),(93,-3.7,11,2.8)]
 def sleeve(u,row):
  z,x,y,r=row;v=u*2*pi+pi;r*=np.interp(z,[61,67,74,82,88],[1,.90,.928,.974,1])
  fl=.37*cos(5*v+z*.3)+.17*sin(v*7+z*.2+s)
  # Broad compression creases at bent elbows. Fade out before the caps.
  crease=np.interp(z,[61.9,65,67,68,70,73.7,75.6,77.4,80,84,93],[0,.24,-.45,.38,-.31,.38,-.56,.63,-.24,0,0])
  fl+=crease*(.75+.45*cos(2*v+s*.7))
  fl+=max(0,1-abs(z-83)/8)*.31*cos(3*v+1.2*s)
  slope=np.interp(z,[62,73,79,85,91],[.455,.42,.32,.22,.04])
  p=vec([x+(r+fl)*cos(v),s*y+(r+fl)*sin(v)*1.01,z+s*slope*r*sin(v)+.65*cos(2*v-z*.32)+1.08*crease*sin(3*v+s*z*.15)])
  return p,arm(z)
 strip(arraygrid(np.linspace(0,1,21),rows,sleeve),8)
 for row,point,flip in [(rows[-1],((-3.7,11*s,93.43),arm(93)),False),(rows[0],((3.1,31.8*s,61.6),arm(62)),True)]:
  x0=vert(*point,8)
  for i in range(21):
   p=vert(*sleeve(i/20,row),8,i/20,0 if not flip else 1)
   if i:tris.append((x0,p,p-1) if flip else (x0,p-1,p))
 ring([(3.42,32.5*s,60.4,4,4,e),(3.2,32*s,61.3,4.6,4.8,e),(2.5,30.6*s,64.6,5.12,5.23,e),(2.3,30*s,65,5.2,5.31,e)],16,13,.055,rag=2.3)
 # gloves
 ball((4.1,33*s,60.6),(3.65,3.9,4.45),h,4,13,7)
 if s<0:
  # Closed right hand follows the local axis of the game prop
  axis=unit(vec([.24,-.55,-.85]));sidevec=unit(np.cross(axis,[1,-.12,0]));outvec=np.cross(axis,sidevec)
  def palm(t,u,v):return vec([5.05,-32.7,57.4])+t*axis+u*sidevec+v*outvec
  ball(palm(0,1.15,1.4),(2.7,2.96,2.93),h,4,11,6)
  for k in range(4):
   t=(k-1.5)*1.73
   tube([palm(t,3,1.4),palm(t,2.35,-.55),palm(t,1.5,-1.7),palm(t,-.31,-2.08),palm(t,-1.75,-.96),palm(t,-1.97,.32)],[1.62,1.29,1.21,1.19,1.06,.82],h,5,8)
  tube([palm(-2,1,2.1),palm(-2.3,-1.5,2.2),palm(-1.15,-2.8,.5),palm(1,-2.57,-.63)],[1.75,1.58,1.32,1.07],h,4,9)
 else:
  for j in range(4):
   x=1.7+j*1.67;y=s*(35.6-j*.5)
   tube([(x,y,59.9),(x+.4,y+s*.15,57),(x+.75,y-s*.43,54.4+.7*abs(j-2)),(x+.8,y-s*1.6,53.3+.7*abs(j-2)),(x+.8,y-s*2,53.1+.7*abs(j-2))],[1.35,1.15,1.,.82,.43],h,5,7)
  tube([(6.1,31*s,61),(7.5,30.3*s,59),(6,30.1*s,56.5)],[1.64,1.54,1.14],h,5)
print('body',len(vertices),len(tris))
neck='neck_0';head='head'
trunk([(59.5,.5,8.3,11.2),(60,.5,8.61,11.5),(62.7,.5,8.65,11.6),(63.1,.5,8.48,11.3)],4)
panel([(9.23,-2,60.05),(9.23,2,60.05),(9.23,2,62.65),(9.23,-2,62.65)],'pelvis',11)
panel([(9.27,-1.5,60.5),(9.27,1.5,60.5),(9.27,1.5,62.25),(9.27,-1.5,62.25)],'pelvis',4)
# Crown, harness, turned mask shell and vent interiors.
def goalie_head():
 from facepaint import openings
 from scipy.spatial import Delaunay
 startV,startT=len(vertices),len(tris)
 def tile(p,kind,u=.5,v=.5):
  U=.008+.088*u if kind in ('skin','dark') else .905+.083*u
  V=.008+.088*v if kind=='skin' else .905+.083*v
  return vert(p,head,7,U,V)
 ring([(-4,0,89,4.5,4.3,'spine_3'),(-4,0,92,5.7,5.2,neck),(-3.5,0,94,5.3,5.2,neck),(-2.7,0,96,4.9,4.7,mix(neck,head,.5)),(-2.5,0,99,4.9,4.8,head)],19,14,.09)
 for j in range(4):
  z=91.75+j*1.16
  ring([(-3.87,0,z,5.47,5.26,neck),(-3.84,0,z+.68,5.59,5.49,neck),(-3.81,0,z+1.14,5.13,5.17,neck)],19,[6,12,14,4][j],.087)
 # Underlying mottled skull with raised horizontal ridges at the nape.
 for j in range(17):
  b=sin(-1.52+3.04*j/16)
  z=100.99+b*8.04
  for i in range(25):
   t=2*pi*i/24
   r=sqrt(1-b*b)*(1+.025*cos(8*t+6*b)*sin(8*b)+.016*sin(17*b-5*t))
   p=(-3.62+6.64*cos(t)*r,5.99*sin(t)*r,z)
   l=tile(p,'skin',abs(1-((i/3)%2)),abs(1-((j/3)%2)))
   if i*j:quad(l-26,l-25,l,l-1)
  if j in (0,16):
   for i in range(1,23):
    t=(l-24,l-24+i,l-24+i+1);tris.append(t if j else t[::-1])
 for s in [-1,1]:
  ball((-3.6,s*5.68,100.17),(1.16,.59,1.73),head,12,9,6)
  ball((-3.9,s*6.15,100.31),(.63,.28,1),head,4,8,5)
 # Perimeter of strap swept along the skull. X follows the band width,
 # Y follows the band depth and the path advances in X cross Y.
 def band(path,mat):
  profile=[(-.86,-.09),(.86,-.09),(1,.08),(1,.38),(.78,.52),(-.78,.52),(-1,.38),(-1,.08)]
  for j,(p,x,y) in enumerate(path):
   for k,(u,v) in enumerate(profile):
    l=vert(vec(p)+vec(x)*u+vec(y)*v,head,mat,j/(len(path)-1),.5+.44*u)
    q=l-1 if k else l+7
    if j:quad(q-8,l-8,l,q)
   if j in [0,len(path)-1]:
    for i in range(1,7):
     t=(l-7,l-7+i,l-7+i+1);tris.append(t if j else t[::-1])
 band([((-3.5+6.9*cos(t),6.10*sin(t),101.3-.84*cos(t)),(0,0,1.07),(cos(t),sin(t),0)) for t in np.linspace(.77,2*pi-.77,32)],4)
 band([((-3.52+6.5*cos(t),0,101+7.906*sin(t)),(0,-1.015,0),(cos(t),0,sin(t))) for t in np.linspace(1.57,3.31,20)],4)
 band([((-3.52,0,108.906),(0,1.01,0),(0,0,1)),((-2.1,0,108.84),(0,1.01,0),(0,0,1)),((-.6,0,108.78),(0,1.01,0),(.05,0,1)),((1.32,0,108.66),(0,1.01,0),(.14,0,1))],4)
 ball((-0.42,0,107.8),(2.25,1.66,1.03),head,4,10,6)
 # Crossed leather retaining patch and buckle.
 ball((-10.72,0,102.02),(.35,1.67,1.4),head,4,10,5)
 for s in [-1,1]:
  for z in [101.32,102.74]:
   ball((-10.96,.94*s,z),(.12,.18,.18),head,9,7,4)
 # Drill the planar blank before mapping its triangles to a curved shell.
 holes=list(openings())
 def maskpoint(a,b,dx=0):
  # The damaged upper edge is cut inward at the right temple.
  nick=max(0,1-abs(a-.327)/.069)*max(0,(b-.74)/.204)
  b-=.138*nick
  x=5.32-5.34*a*a-4.09*b*b-.29*b
  x+=1.57*exp(-54*a*a-25*(b+.078)**2)
  x-=1.11*exp(-24*(abs(a)-.4)**2-57*(b-.16)**2)
  x+=.48*exp(-149*(b-.30-.105*abs(a))**2)*exp(-6*a*a)
  x+=.44*exp(-67*(abs(a)-.54)**2-46*(b+.1)**2)
  x-=.31*exp(-176*(b+.258)**2-17*a*a)
  return vec([x+dx,6.63*a*(.997+.094*b),101.08+b*8.43+.14*a])
 def surface(a,b,off=0):return vert(maskpoint(a,b,off),head,7,.5+.5*a,.5-.5*b)
 xy=[];loops=[]
 for p in holes:
  a,b,w,h,n,style=p
  ang=np.arange(n)*2*pi/n
  # Elliptic eye rims have a slight cant and flatter tops.
  ringxy=np.array([a+w*np.cos(ang),b+h*np.sin(ang)]).T
  if style=='eye':ringxy[:,1]+=.018*np.sign(a)*np.cos(ang)-.016*np.cos(2*ang)
  loops.append(list(range(len(xy),len(xy)+n)))
  xy.extend(ringxy)
  if style=='eye':xy.extend((ringxy-[a,b])*1.24+[a,b])
 angles=list(np.linspace(0,2*pi,88,endpoint=False))
 angles+=list(np.arccos([.325,.273,.378]))
 rim=list(range(len(xy),len(xy)+len(angles)))
 xy.extend([(cos(t),sin(t)) for t in sorted(angles)])
 samples=[]
 for j,b in enumerate(np.arange(-.966,.98,.050)):
  for a in np.arange(-.954+.031*(j%2),.97,.061):
   if a*a+b*b>.956**2:continue
   if any(((a-u)/(w+.023))**2+((b-v)/(h+.022))**2<1 for u,v,w,h,_,_ in holes):continue
   samples.append((a,b))
 xy=np.array([*xy,*samples]);faces=Delaunay(xy).simplices
 # Remove just the caps of each loop. Verify that every aperture has a complete rim.
 keep=np.ones(len(faces),bool)
 for loop in loops:keep&=~np.all((faces>=loop[0])&(faces<=loop[-1]),axis=1)
 faces=faces[keep]
 edges={}
 for face in faces:
  for i in range(3):
   a,b=sorted([face[i-1],face[i]])
   edges[a,b]=edges.get((a,b),0)+1
 for loop in loops+[rim]:
  for i,k in enumerate(loop):assert edges.get(tuple(sorted((loop[i-1],k))))==1
 origin=len(vertices)
 for a,b in xy:surface(a,b)
 tris.extend(tuple(face+origin) for face in faces)
 def bridge(a,b,flip=False):
  for i in range(len(a)):
   q=(a[i-1],a[i],b[i],b[i-1])
   quad(*(q[::-1] if flip else q))
 for loop,(a,b,w,h,n,kind) in zip(loops,holes):
  prev=[tile(maskpoint(u,v),'dark') for u,v in xy[loop]]
  lens=kind=='eye'
  center=vec([a,b])
  for depth,scale,style in [(-.13,.91 if lens else .83,'dark'),(-.61 if lens else -.44,.85 if lens else .75,'dark')]:
   coords=(xy[loop]-center)*scale+center
   current=[tile(maskpoint(u,v,depth),style,i/n,.57) for i,(u,v) in enumerate(coords)]
   bridge(prev,current)
   prev=current
  mid=tile(maskpoint(a,b,-.86 if lens else -.59),'dark')
  for i,k in enumerate(prev):tris.append((mid,prev[i-1],k))
 # Form the rolled edge and a dark rear lip that meets the underlying head.
 prev=[origin+i for i in rim]
 for depth,scale in [(-.17,1.008),(-.46,.998),(-1.14,.95),(-2.85,.66),(-4.25,.53)]:
  if depth==-1.14:
   prev=[tile(vertices[i][0],'rust') for i in prev]
  current=[surface(a,b,depth) if depth>-.5 else tile(maskpoint(a,b,depth),'rust') for a,b in xy[rim]*scale]
  bridge(prev,current,True)
  prev=current
 # Leather anchor tabs and inset brass fasteners.
 for s in [-1,1]:
  ball((.31,6.15*s,101.25),(1.97,.57,1.16),head,4,11,5)
  ball((1.02,6.62*s,101.25),(.56,.25,.58),head,11,10,5)
  ball((1.02,6.84*s,101.25),(.31,.11,.33),head,9,8,5)
  for a,b in [(.653,.294),(.638,-.35)]:
   p=maskpoint(a*s,b)
   ball(p,(.34,.305,.33),head,4,8,4)
   ball(p+[.177,.136*s,0],(.225,.175,.213),head,9,7,4)
 ball((1.27,0,108.39),(1.05,1.12,1.04),head,4,10,6)
 ball((2.12,0,108.36),(.31,.46,.36),head,11,8,5)
 ball((2.36,0,108.34),(.16,.26,.25),head,9,7,4)
 print('mask',len(vertices)-startV,len(tris)-startT)
goalie_head()

# weathered metal prop
h='hand_R'
origin=vec([5.05,-32.7,57.4]);axis=unit(vec([.24,-.55,-.85]))
width=unit(np.cross(axis,[1,-.12,0]));thick=np.cross(axis,width)
def blade(t,u=0,w=0):return origin+axis*t+width*u+thick*w
tube([blade(-7),blade(-6),blade(4),blade(5)],[1.24,1.07,.97,1.1],h,4,10)
tube([blade(4.8),blade(5.6)],[1.44,1.47],h,11,10)
stations=[(5.45,-1.32,1.46),(7,-1.63,1.48),(23,-1.98,1.71),(27,-1.94,1.76),(30,-1.13,1.8),(32,.26,1.81),(33.25,1.76,1.82)]
for j,(t,x,y) in enumerate(stations):
 for i,(u,w) in enumerate([(x,0),(x+.22*(y-x),-.22),(y,-.22),(y,.22),(x+.22*(y-x),.22)]):
  l=vert(blade(t,u*1.115,w),h,10,[.99,.62,.06,.06,.62][i],min(t/34,1))
  if j:
   q=l-1 if i else l+4;quad(q-5,l-5,l,q)
tris.extend([(l-4,l-3,l-2),(l-4,l-2,l-1),(l-4,l-1,l)])
# surface
from tailoring import finish_geometry
assert len(vertices)==13604
finish_geometry(vert,quad,tube,ball,body,mix,collar_rise,collar_flare)
pos,uv,joints,weights=map(np.array,zip(*vertices))
from coat_fit import fit as fit_coat, WINNER
fit_coat(pos,joints,weights,names,globals().get("coat_revision",WINNER))
faces=np.array(tris)
v=pos[faces];fn=unit(np.cross(v[:,1]-v[:,0],v[:,2]-v[:,0]))
norm=np.zeros_like(pos)
for i in range(3):np.add.at(norm,faces[:,i],fn)
from collections import defaultdict
groups=defaultdict(list)
for i,p in enumerate(pos.round(5)):groups[tuple(p)].append(i)
for g in groups.values():
 if len(g)>1:norm[g]=norm[g].sum(0)
norm=unit(norm);norm[np.linalg.norm(norm,axis=1)<.1]=[1,0,0]
np.savez(globals().get('model_output','model.npz'),pos=pos,norm=norm,uv=uv,joints=joints,weights=weights,faces=faces)
print('final',len(vertices),len(faces),np.unique(joints),np.min(pos,0),np.max(pos,0))
