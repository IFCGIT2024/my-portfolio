"""Matched camera comparisons. Run inside a verified v0.4 build with a decoded v0.3 directory."""
from pathlib import Path
from functools import lru_cache
import math
import numpy as np
from PIL import Image,ImageDraw,ImageFont
from view import Mesh,model_space,local_frames,kv,pa,rest

IDLE='out_of_combat_stand_idle'
RUN='out_of_combat_run_n'
QUICK='melee_quick_1'
CLIPS=Path('models/heroes_wip/drifter/clips')
@lru_cache(64)
def motion(folder,name,options=True):
    if name=='bind':return rest[None]
    layer='stance' if name.startswith('out_of_combat_') else 'optional'
    path=Path(folder)/layer/CLIPS/(name+'.vnmclip_c')
    if not options or not path.exists():path=Path(folder)/'work'/CLIPS/path.name
    clip=kv.load(path)
    assert not clip.get('m_bIsAdditive')
    result=model_space(local_frames(clip),pa)
    assert np.isfinite(result).all()
    return result

@lru_cache(10)
def mesh(folder,level=0):
    return Mesh(Path(folder)/f'lod{level}.npz',Path(folder)/'decoded.png')

def compose(images):
    out=Image.new('RGB',(sum(i.width for i in images),images[0].height))
    col=0
    for im in images:
        out.paste(im,(col,0));col+=im.width
    return out

def study(old,current,view,frame=0,w=480,h=562,ss=2):
    # In clip-only views all tracks use the exact same current mesh.
    # In mesh-only views both sides use the current version of the motion.
    paths=(old,current);clip=IDLE;only_mesh=False;only_motion=False
    angle,el,centre,span=-.4,.035,(0,0,51),113
    if view=='rear':angle=2.91;el=.10
    if view=='head':
        angle=-.35;centre=(1,0,91.8);span=30;only_mesh=True
    if view=='back':
        angle=3.1;centre=(0,0,78);span=61;only_mesh=True
    if view=='pocket':
        clip=QUICK;angle=-.33;centre=(5,0,60);span=50;only_mesh=True
    if view=='run':
        clip=RUN;angle=-1.12;centre=(-12,0,45);span=111
    if view in ('quick','side','behind','motion','stock'):
        clip=QUICK;angle={'side':-1.36,'behind':2.94}.get(view,-.7)
        centre=(0,0,48);span=148 if view!='behind' else 160
        if view=='side':centre=(8,0,48)
        only_motion=view in ('motion','stock')
    if view=='stock':paths=(old,old,current)
    images=[]
    for i,folder in enumerate(paths):
        pose=motion(current if only_mesh else folder,clip,not (view=='stock' and i==0))[frame]
        images.append(mesh(current if only_motion else folder).render(pose,angle,el,w,h,centre,span,ss))
    return images

def blind(old,current,dest):
    import secrets
    dest=Path(dest);dest.mkdir(exist_ok=True)
    key={}
    for label,views in [('I',[('front',0),('rear',0),('head',0),('pocket',4)]),
                        ('II',[('motion',i) for i in [4,5,6,7,8,9,11,14]]),
                        ('III',[('run',i) for i in [0,3,5,8,11,14]])]:
        reverse=bool(secrets.randbits(1));key[label]='A' if reverse else 'B'
        rows=[]
        for view,fr in views:
            w=310 if label=='I' else 175
            pair=study(old,current,view,fr,w,int(1.18*w),ss=2)
            rows.append(pair[::-1] if reverse else pair)
        panels=[compose(group) for group in zip(*rows)]
        output=Image.new('RGB',(panels[0].width+32,panels[0].height*2),'#18242b')
        for i,pan in enumerate(panels):
            output.paste(pan,(32,i*pan.height))
            ImageDraw.Draw(output).text((6,(i+.5)*pan.height),['A','B'][i],fill='white',font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',20))
        output.save(dest/(label+'.jpg'),quality=93)
    (dest.parent/(dest.name+'-key.txt')).write_text(str(key))

if __name__=='__main__':
    import sys
    blind(Path(sys.argv[1]),Path('.'),sys.argv[2])
