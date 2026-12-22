"""Compare every quick and the stock charged control against the full archive."""
import csv,sys
from matched import *
from sheets import header,label
from scipy.spatial.transform import Rotation
from reel import font,accent,paper

def report(old,target=Path('kit')):
    new=Path('.')
    with open(target/'quick-decoded.csv','w') as file:
        wr=csv.writer(file)
        wr.writerow(['name','source','sample','seconds','right_wrist_x','right_wrist_y','right_wrist_z','wrist_deg_s_to_next','helper_gap','last_frame_interval'])
        clips=sorted((Path('work')/CLIPS).glob('melee_quick*.vnmclip_c'))+[Path('work')/CLIPS/'melee_hit.vnmclip_c']
        assert len(clips)==9
        pic=header(1400,2050,'Six quick clips and three controls')
        d=ImageDraw.Draw(pic)
        chart=header(1410,715,'Right wrist   /   degrees per second')
        cd=ImageDraw.Draw(chart)
        for i,src in enumerate(clips):
            name=src.stem; clip=kv.load(src)
            path=Path('optional')/CLIPS/src.name
            changed=name not in ('melee_quick_2_down','melee_quick_2_up','melee_hit')
            assert path.exists()==changed and (old/path).exists()==changed
            dt=clip['m_flDuration']/(clip['m_nNumFrames']-1)
            variants=[('stock',motion(new,name,False)),('0.3',motion(old,name)),('0.4',motion(new,name))]
            v,w=variants[1][1],variants[2][1]
            if changed:
                for p in [path,old/path]:
                    mod=kv.load(p)
                    for key in ('m_nNumFrames','m_flDuration','m_events','m_rootMotion','m_syncTrack','m_skeleton'):assert mod[key]==clip[key]
                assert np.array_equal(v[:5,5:28],w[:5,5:28]) and np.array_equal(v[:,20:26],w[:,20:26])
            else:assert np.array_equal(w,v) and np.array_equal(v,variants[0][1])
            for which,poses in variants:
                r=poses[:,17,:3,:3]
                speed=Rotation.from_matrix(r[1:]@r[:-1].transpose(0,2,1)).magnitude()*180/np.pi/dt
                gap=np.linalg.norm(poses[:,4,:3,3]-poses[:,17,:3,3],axis=1)
                if changed and which=='0.4':assert gap.max()<.03
                for k,p in enumerate(poses):
                    wr.writerow([name,which,k,round(dt*k,6),*p[17,:3,3],speed[k] if k<len(speed) else '',gap[k],dt])
                if name==QUICK:
                    color={'stock':'#9eabb2','0.3':'#ff976e','0.4':accent}[which]
                    X=lambda k:100+65*(k-4);Y=lambda y:565-.42*y
                    if which=='stock':
                        for j in [0,250,500,750,1000]:
                            cd.line((95,Y(j),1300,Y(j)),fill='#37464c')
                            cd.text((77,Y(j)),str(j),anchor='rm',font=font(16),fill=paper)
                        for k in range(4,20):
                            cd.text((X(k),589),str(k),anchor='mm',font=font(15),fill=paper)
                    xy=[(X(k),Y(val)) for k,val in enumerate(speed) if k>=4]
                    cd.line(xy,fill=color,width=4)
                    for x,y in xy:cd.ellipse((x-4,y-4,x+4,y+4),fill=color)
                    cd.text((1170,151+['stock','0.3','0.4'].index(which)*45),which,fill=color,font=font(22,'Sans-Bold'))
            y=96+215*i
            d.text((29,y+52),name.replace('melee_','').replace('_',' '),fill=paper,font=font(20,'Sans-Bold'))
            d.text((29,y+89),'0.4' if changed else 'Original clip',fill=accent,font=font(17))
            frames=[0,3,4,5,7,len(w)//2,len(w)-1]
            for j,k in enumerate(frames):
                x=245+163*j
                pic.paste(mesh(new).render(w[k],-.75,.06,161,173,(0,0,48),155,2),(x,y))
                d.text((x+81,y+186),str(k).zfill(2),fill=paper,font=font(15),anchor='mm')
        cd.text((100,654),'Quick 1    /    interval starting at sample    /    attack event at sample 04',fill=paper,font=font(21))
        chart.save(target/'Wrist.png');pic.save(target/'Actions.jpg',quality=94)
if __name__=='__main__':report(Path(sys.argv[1]))
