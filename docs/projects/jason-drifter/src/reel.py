"""Silent 30 fps review reel. Uses v04 site images plus an orthographic model turn."""
import subprocess,sys
from matched import *
def font(size,style='Sans'):
    return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVu'+style+'.ttf',size)
large,sub,small=font(37,'Serif'),font(20,'Sans-Bold'),font(18,'SansMono')
paper='#f3f1e9';ink='#111a20';accent='#d7eab7'
def title(frame,caption,info):
    d=ImageDraw.Draw(frame)
    d.text((64,55),caption,font=large,fill=paper,anchor='lm')
    d.text((1216,55),'JASON  /  DRIFTER     0.4',font=small,fill=accent,anchor='rm')
    d.line((64,100,1216,100),fill='#39484f')
    d.line((64,690,1216,690),fill='#39484f')
    d.text((64,722),info,font=small,fill=paper,anchor='lm')
    d.text((1216,722),'OFFLINE   /   30 FPS',font=small,fill='#afbdc3',anchor='rm')
    return d
def make(site,out):
    mux=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','1280x768','-r','30','-i','pipe:0','-c:v','libx264','-preset','veryfast','-crf','16','-threads','3','-pix_fmt','yuv420p','-movflags','+faststart',str(out)],stdin=subprocess.PIPE)
    def emit(pic,n=1):
        data=pic.tobytes()
        for _ in range(n):mux.stdin.write(data)
    def sequence(view,titletext,labels,info,reps=1,hold=1):
        count=18 if view=='run' else 21
        for rep in range(reps):
            for i in range(count):
                if i==20 and rep+1<reps:continue
                frame=Image.new('RGB',(1280,768),ink)
                d=title(frame,titletext,info)
                pic=Image.open(site/(view+str(i).zfill(2)+'.webp')).convert('RGB')
                pic.thumbnail((1152,508),Image.Resampling.LANCZOS)
                x=(1280-pic.width)//2
                frame.paste(pic,(x,407-pic.height//2))
                for k,l in enumerate(labels):
                    d.text((int(x+(k+.5)*pic.width/len(labels)),133),l,font=sub,fill=accent if k==len(labels)-1 else paper,anchor='mm')
                d.rectangle((64,675,1216,678),fill='#35424c')
                d.rectangle((64,675,64+1152*i//(count-1),678),fill=accent)
                if count==21:d.rectangle((292,670,296,682),fill='#ef8862')
                emit(frame,hold)
    trio=['Drifter motion','0.3','0.4']
    pair=['0.3','0.4']
    sequence('stock','Quick melee   /   full speed',trio,'Same mesh on all three. The orange tick marks the original attack event.',5)
    sequence('stock','Quick melee   /   quarter speed',trio,'Watch the right wrist after sample 04.',1,4)
    sequence('behind','From behind   /   full speed',pair,'Each build uses its own mesh and quick clip.',4)
    sequence('side','In profile   /   half speed',pair,'The prop still turns edge-on near full extension.',2,2)
    sequence('run','Forward run   /   full speed',pair,'Lower-body tracks stay fixed. The head sits higher in the stride.',6)
    m=mesh(Path('.'));pose=motion(Path('.'),IDLE)[0]
    for i in range(121):
        t=i/120
        frame=Image.new('RGB',(1280,768),ink)
        title(frame,'Costume study   /   0.4','Decoded model and colour atlas in a fixed idle pose.')
        a=-.38+2*math.pi*t
        frame.paste(m.render(pose,a,.04,548,556,(0,0,51),113,2),(68,117))
        frame.paste(m.render(pose,a,.04,590,556,(-1,0,82),54,2),(622,117))
        emit(frame,15 if i in (0,120) else 1)
    mux.stdin.close();assert mux.wait()==0
if __name__=='__main__':make(*map(Path,sys.argv[1:]))
