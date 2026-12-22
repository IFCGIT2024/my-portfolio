"""Replay the atlas experiment on the v0.3 decoded geometry and movement.

From an unpacked v0.3 build directory (not a newer model), run the v0.4
art_study.py with an empty destination path. No base inputs are changed.
"""
from pathlib import Path
import sys
import csv
from PIL import Image
import numpy as np
from view import Mesh,model_space,local_frames,kv,pa
from finish import finish,MIX
import tex

source=Path('models/heroes_wip/drifter')
def coverage(im):
    return np.asarray(im.convert("RGB"),float)
def lightness(rgb):
    # Luma in display code values, not scene irradiance.
    return rgb @ np.array([.2126,.7152,.0722])
def trial(out):
    out.mkdir(parents=True,exist_ok=True)
    p=Path('stance')/source/'clips/out_of_combat_stand_idle.vnmclip_c'
    pose=model_space(local_frames(kv.load(p)),pa)[0]
    model=Mesh()
    olduv=model.uv.copy()
    islands=(olduv*4).astype(int) @ [1,4]
    assert len(olduv)==13604 and (islands==15).sum()==0
    assert (islands[2895:3117]==8).all()
    model.uv[2895:3117]+=[.75,.25]
    newuv=model.uv.copy()
    # 4x sampling. Full character height is about 128 pixels.
    def render(angle=np.pi):
        return model.render(pose,angle,.05,100,136,(0,0,51),109,ss=4,alpha=True)
    def materialtex(ids):
        im=Image.new("RGB",(2048,2048))
        for k,c in ids:
            im.paste(c,(512*(k%4),512*(k//4),512*(k%4+1),512*(k//4+1)))
        return np.array(im)
    model.tex=materialtex([])
    shadow=coverage(render())
    model.tex=materialtex([(0,(205,0,0)),(8,(0,205,0)),(15,(0,0,205))])
    dif=coverage(render())-shadow
    mask=np.where(dif.max(2)>52,dif.argmax(2)+1,0)
    def means(data):
        y=lightness(data)
        coat,sleeve,flap=[np.mean(y[mask==k]) for k in (1,2,3)]
        return np.array([coat,sleeve,flap,sleeve-coat,flap-coat])
    def contrast(data,level=1):
        return means(shadow+(data-shadow)*level)
    def title():
        return ['body','sleeves','yoke','sleeve_delta','yoke_delta']
    raw=Image.open('atlas.png').convert('RGB')
    final=raw.copy()
    finish(final,(1.,1.,1.,MIX[-1]))
    before=raw.copy()
    before.paste(raw.crop((0,1024,512,1536)),(1536,1536))
    model.tex=np.array(before)
    zero=coverage(render())
    model.tex=np.array(final)
    full=coverage(render())

    def loss(params):
        # Keep the jacket in the same value family, separate it internally.
        # Compare the same subregions across the endpoint renders. Interpolate
        # region means for screening only, then retest actual BC7 finalists.
        est=means(zero)[:3]+np.array(params)*(means(full)[:3]-means(zero)[:3])
        body,sleeve,flap=est
        return ((sleeve-body-20)**2+(flap-body-40)**2+.7*(body-means(zero)[0])**2
                +25*np.sum((np.asarray(params)-.75)**2))
    a=np.zeros(3)
    with (out/'art-search.csv').open('w',newline='') as log:
        w=csv.writer(log)
        w.writerow(['step','body_mix','sleeve_mix','yoke_mix','cost','decision'])
        def record(step,p,decision):
            w.writerow([step,*p,round(loss(p),5),decision])
        record(0,a,'baseline')
        for step in (.25,.125,.0625,.03125):
            for _ in range(6):
                wins=0
                for idx in [0,1,2]:
                    for sign in [1,-1]:
                        q=a.copy()
                        q[idx]+=step*sign
                        if q[idx]<0 or q[idx]>1:continue
                        kept=loss(q)+.05<loss(a)
                        record(step,q,'keep' if kept else 'reject')
                        if kept:a=q;wins+=1
                if not wins:break
    print('Mix (body, sleeve, yoke)',a, 'predicted',means(zero),means(full),flush=True)
    winner=(a[0],a[2],a[1],MIX[-1])
    old=next((Path('mod')/source/'materials').glob('*lower_body_color*'))
    orig=Path('work')/source/'materials'/old.name
    both=[]
    with (out/'art-decoded.csv').open('w',newline='') as stream:
        log=csv.writer(stream)
        log.writerow(['build','mip','diffuse_gain',*title()])
        for k,params in [('v03',None),('screened',winner),('selected',MIX)]:
            model.uv=olduv if k=='v03' else newuv
            if params is not None:
                im=raw.copy()
                finish(im,params)
                archive=tex.replace(orig,out/(k+'_'+old.name),im)
            else:archive=old
            for mip in [0,3]:
                image=tex.decode(archive,mip).convert('RGB')
                model.tex=np.array(image.resize((2048,2048),Image.Resampling.NEAREST))
                frame=render()
                both.append(frame)
                arr=coverage(frame)
                for gain in (1,.62):
                    values=contrast(arr,gain)
                    print(k,mip,gain,*np.round(values,2),flush=True)
                    log.writerow([k,mip,gain,*np.round(values,3)])
    grid=Image.new('RGB',(300,272),'#17222b')
    for i,frame in enumerate(both):
        grid.paste(frame,((i//2)*100,(i%2)*136),frame.getchannel('A'))
    grid.resize((900,816),Image.Resampling.NEAREST).save(out/'art-detail.png')
if __name__=='__main__':trial(Path(sys.argv[1]))
