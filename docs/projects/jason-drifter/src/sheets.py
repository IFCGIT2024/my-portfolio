"""Offline model review plates, generated from the final read-back."""
from matched import *
from view import C,ptr,dll,bg
from reel import font,ink,accent,paper
import subprocess

def header(W,H,heading):
    p=Image.new('RGB',(W,H),ink);d=ImageDraw.Draw(p)
    d.text((34,47),heading,font=font(34,'Serif'),anchor='lm',fill=paper)
    d.text((W-32,47),'JASON   /   DRIFTER     0.4      ·      OFFLINE',font=font(17,'SansMono'),anchor='rm',fill=accent)
    return p
def label(p,x,y,s):
    ImageDraw.Draw(p).text((x,y),s,font=font(18,'Sans-Bold'),fill=accent,anchor='mm')
def diagnostic(m,pose,ang,el,mode):
    W,H=880,1120
    P,N=m.pts(pose);c,s=np.cos(ang),np.sin(ang);q,t=np.cos(el),np.sin(el)
    R=np.array([[-s,c,0],[-t*c,-t*s,q],[q*c,q*s,t]]).T
    z=(P-(0,0,51))@R
    f=H/113
    if mode==4:
        # Simple pinhole projection. Vertical field 45 degrees. Preview only.
        focal=.5*H/np.tan(np.pi/8)
        f=focal/(154-z[:,2])
    z[:,:2]*=np.broadcast_to(f,(len(z),))[:,None]*[1,-1]
    z[:,:2]+=[W/2,H/2]
    v=np.column_stack((z,N@R,m.uv)).astype('f')
    tex=m.tex if mode==4 else np.full_like(m.tex,165)
    im=bg(W,H,.45).copy();depth=np.full((H,W),-999,dtype='f')
    lib.draw(W,H,ptr(im),ptr(depth),ptr(tex),ptr(v),ptr(m.f),len(m.f),mode)
    if mode in [0,4]:
        mask=np.zeros((H,W),'uint8');dll.occlusion(W,H,ptr(im),ptr(depth),C.c_float(H/113),ptr(mask))
    return Image.fromarray(im).resize((440,560),Image.Resampling.LANCZOS)
if __name__=='__main__':
    src=Path('render.cpp').read_text().replace('int*f,int n){','int*f,int n,int mode){')
    mark='im[3*j+i]=clamp(val,0.f,255.f);'
    src=src.replace(mark,'''if(mode==1)val=127.f*(1.f+(i==0?X:i==1?Y:Z));
if(mode==2){
 float d=min({u*abs(det)/(hypot(cx,cy)+1e-5),v*abs(det)/(hypot(bx,by)+1e-5),r*abs(det)/(hypot(bx-cx,by-cy)+1e-5)});
 val=d<.85?(i==0?140:225):val*.23;
}
if(mode==3){int tile=tx/512+4*(ty/512);val=88+75*cosf(tile*2.4f+i*2.1f)+34*Z;}
'''+mark)
    subprocess.run(['g++','-x','c++','-O2','-shared','-fPIC','-','-o','debugrender.so'],input=src.encode(),check=True)
    lib=C.CDLL('./debugrender.so')
    m=mesh(Path('.'));pose=motion(Path('.'),IDLE)[0]
    path=Path('kit')
    pic=header(1760,720,'Costume turnaround')
    for i,a in enumerate([0,-.72,-1.57,3.14]):
        pic.paste(m.render(pose,a,.04,440,560,(0,0,51),113,3),(440*i,97))
        label(pic,i*440+220,684,['Front','Three-quarter','Profile','Back'][i])
    pic.save(path/'Turnaround.jpg',quality=95)
    pic=header(1760,720,'Surface inspection')
    for i,mode in enumerate([0,1,2,3]):
        pic.paste(diagnostic(m,pose,-.55,.05,mode),(i*440,97))
        label(pic,i*440+220,684,['Clay','View-space normals','Triangle edges','Atlas regions'][i])
    pic.save(path/'Surfaces.png')
    pic=header(1760,720,'Perspective study    /    45° vertical')
    for i,j in enumerate([0,4,6,11]):
        pic.paste(diagnostic(m,motion(Path('.'),QUICK)[j],2.94,.16,4),(i*440,97))
        label(pic,i*440+220,684,['Opening','Event 04','Recovery 06','Recovery 11'][i])
    pic.save(path/'Perspective.jpg',quality=95)
    pic=header(1500,1044,'Silhouette and value')
    for i,a in enumerate([-.22,2.95]):
        raw=m.render(pose,a,.06,400,464,(0,0,51),113,3,True)
        raw=raw.crop(raw.getbbox())
        gray=raw.convert('L').convert('RGB')
        solid=Image.new('RGB',raw.size,'#e2d8cc')
        x0=i*730+25
        for j,h in enumerate([256,128,64]):
            w=int(raw.width*h/raw.height)
            for k,im in enumerate([raw.convert('RGB'),gray,solid]):
                x=x0+125+k*238-w//2;y=125+j*302
                pic.paste(im.resize((w,h),Image.Resampling.LANCZOS),(x,y+(256-h)//2),raw.getchannel('A').resize((w,h),Image.Resampling.LANCZOS))
            label(pic,x0+360,y+273,('Rear' if i else 'Front')+'   /   '+str(h)+' px')
    pic.save(path/'Scale.png')
