"""Compare two noncombat builds. Run in the newer staged build directory."""
import argparse
import csv
from pathlib import Path
import numpy as np
from posture import FILES, INPUT, OUTPUT, P, balance, candidate, clips, kv, measurements, norms, targets, verify_stance


def offset(world):
    return norms((world[:,19,:2,3]-world[:,5,:2,3]).mean(0))


def search(previous):
    # Fit on two deep leans only. Leave other headings for regression testing.
    inputs=[]
    with (previous/'kit/posture-scores.csv').open() as src:
        for row in csv.DictReader(src):
            name=row['clip']
            aim={FILES[2]:11.15,FILES[4]:13.50}.get(name)
            if aim is None:continue
            raw=kv.load(INPUT/(name+'.vnmclip_c'))
            loc=clips.local_frames(raw)
            world=clips.model_space(loc,P)
            params=[float(row[k]) for k in ('square','rise','arms','damping')]
            local=candidate(loc,world,params,targets(world,False))
            inputs.append((local,measurements(clips.model_space(local,P)),aim))
    assert len(inputs)==2
    point=np.array([0.,1.])
    best=np.inf
    with open('movement-search.csv','w',newline='') as f:
        w=csv.writer(f,lineterminator='\n')
        w.writerow(['gain','exponent','n_offset','e_offset','cost','decision'])
        for size in [1.,.5,.25,.125,.0625,.03125]:
            for _ in range(4):
                change=False
                for delta in [(0,0),(size,0),(-size,0),(0,size*.2),(0,-size*.2)]:
                    if delta==(0,0) and np.isfinite(best):continue
                    trial=point+delta
                    gain,power=trial
                    if not (0<=gain<=2.7 and .75<=power<=1.3 and 14*.25**power<5.2):continue
                    score=.15*(power-1)**2
                    values=[]
                    valid=True
                    for local,base,aim in inputs:
                        test=clips.model_space(balance(local,gain,power),P)
                        vals=measurements(test)
                        valid &= abs(vals[0]-base[0])<2.5 and vals[5]>=base[5]-.25
                        values.append(offset(test))
                        score+=(values[-1]-aim)**2
                    keep=valid and score<best-.0001
                    w.writerow([*trial,*values,score,'keep' if keep else ('reject' if valid else 'constraint')])
                    if keep:
                        best,point,change=score,trial,True
                if not change:break
    print('Best',point,'cost',best)
    return point


UPPER=[9,11,12,13,15,16,17,19]
FEET=[22,25,74,75,76,77]
FIELDS=['offset','shoulder_yaw_deg','arm_swing','min_clearance','head_sway','wrist_peak_u_s',
        'loop_upper_gap','loop_velocity_gap_u_s','loop_foot_gap','low_foot_step']


def rms(v):
    return np.sqrt(np.mean(norms(v)**2))


def inspect(world,dt):
    xyz=world[:,:,:3,3]
    shoulder,_,_,_,arc,clearance=measurements(world)
    shift=xyz[:,19,:2]-xyz[:,5,:2]
    sway=rms(shift-shift.mean(0))
    upper=xyz[:,UPPER]
    velocity=np.diff(upper,axis=0)/dt
    wrist=norms(velocity[:,[3,6]]).max()
    seam=norms(upper[-1]-upper[0]).max()
    speed_gap=norms(velocity[0]-velocity[-1]).max()
    feet=xyz[:,FEET]
    low=feet[:,:,2] <= feet[:,:,2].min(0)+1.5
    contact=low[1:] & low[:-1]
    step=norms(np.diff(feet[:,:,:2],axis=0))[contact].max(initial=0.)
    return np.array([offset(world),shoulder,arc,clearance,sway,wrist,seam,speed_gap,
                     norms(feet[-1]-feet[0]).max(),step])


def compare(previous):
    runs={}
    columns=[key+'_'+field for key in ('old','new') for field in FIELDS]
    with open('movement-decoded.csv','w',newline='') as f:
        w=csv.writer(f,lineterminator='\n')
        w.writerow(['clip','samples','duration_s','max_head_rot_matrix_delta','max_hand_rot_matrix_delta',
                    'max_foot_delta',*columns])
        for name in FILES:
            path=OUTPUT/(name+'.vnmclip_c')
            verify_stance(INPUT/path.name,path)
            raws=[kv.load(file) for file in [previous/path,path]]
            a,b=[clips.model_space(clips.local_frames(raw),P) for raw in raws]
            assert np.array_equal(a[:,[0,5,*range(20,28),*FEET]],b[:,[0,5,*range(20,28),*FEET]])
            delta=np.max(abs(a[:,:,:3,:3]-b[:,:,:3,:3]),axis=(0,2,3))
            assert delta[[13,17,19]].max()<.00085
            sec=raws[0]['m_flDuration']
            x,y=[inspect(world,sec/(len(a)-1)) for world in (a,b)]
            assert y[0]<=x[0]+.001 and abs(y[1]-x[1])<2.5 and abs(x[2]-y[2])<.005 and y[3]>=x[3]-.25
            assert np.array_equal(x[-2:],y[-2:])
            assert y[4]<=x[4]+.001 and y[5]<=x[5]*1.04 and y[6]<=x[6]+.005
            w.writerow([name,len(a),round(sec,5),round(delta[19],7),round(delta[[13,17]].max(),7),
                        abs(a[:,FEET]-b[:,FEET]).max(),*x.round(5),*y.round(5)])
            runs[name]=[world[:,:,:3,3][:,UPPER] for world in (a,b)]
    with open('movement-transitions.csv','w',newline='') as f:
        w=csv.writer(f,lineterminator='\n')
        w.writerow(['clip_A','clip_B','old_rms','new_rms','delta_rms'])
        ring=FILES[2:10]
        pairs=[(FILES[0],name) for name in FILES[1:]]+list(zip(ring,ring[1:]+ring[:1]))
        for i,j in pairs:
            scores=[]
            for a,b in zip(runs[i],runs[j]):
                if i==FILES[0]:a=a[:1]
                scores.append(rms(a-b))
            assert scores[1]<=scores[0]+.001
            w.writerow([i,j,*np.round(scores+[scores[1]-scores[0]],5)])


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('previous',type=Path)
    parser.add_argument('--search',action='store_true')
    args=parser.parse_args()
    search(args.previous)
    if not args.search:compare(args.previous)
