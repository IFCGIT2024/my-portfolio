"""Quick attack ablations and offline decoded motion checks.

Run in a built workspace. The original curves are reconstructed by setting
the recovery parameters to zero, then passed through the same encoder.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import csv

import numpy as np
from scipy.spatial.transform import Rotation
import clips
import kv
import quick_override as quick

BASE=(0.,0.,0.)
# Frozen experiment. Use three additional grounded variants to validate.
TRAIN='melee_quick_1'
VALIDATE=['melee_quick_2','melee_quick_1_down','melee_quick_1_up']
FINAL=['melee_quick_in_air_1','melee_quick_in_air_2']
LIMITS=[(-.75,2.),(-.75,1.5),(0.,8.)]
STEP=[.5,.375,2.]
ERR=.02  # model units, allows for packing non-animated helper translations


def prop_clearance(world):
    """Conservative capsule proxy, axis to limb clearance in model units."""
    rest=clips.skeleton()[2]
    axis=np.array([.24,-.55,-.85])
    points=np.array([5.05,-32.7,57.4])[:,None]+np.outer(axis/np.linalg.norm(axis),np.linspace(5,33,17))
    local=np.linalg.inv(rest[17])@np.r_[points,np.ones((1,17))]
    prop=(world[:,17,:3,:]@local).transpose(0,2,1)
    gaps=[]
    for a,b,r in [(23,24,8),(20,21,8),(21,22,7),(24,25,7),(5,9,13),(11,12,8),(12,13,7)]:
        q=world[:,a,:3,3][:,None,:]
        d=world[:,b,:3,3][:,None,:]-q
        t=np.clip(np.sum((prop-q)*d,axis=2,keepdims=True)/np.sum(d*d,axis=2,keepdims=True),0,1)
        dist=np.linalg.norm((prop-q)-t*d,axis=2).min(1)
        gaps.append(dist-r)
    return np.min(gaps)


def mag(v):
    return np.linalg.norm(v,axis=-1)


def face_area(w):
    """Mean projected prop-face area fraction during early follow-through.

    This proxy excludes occlusion. Inspect rendered silhouettes separately.
    """
    axis=np.array([.24,-.55,-.85])
    axis/=np.linalg.norm(axis)
    u=np.cross(axis,[1,-.12,0])
    normal=clips.skeleton()[2][17,:3,:3].T@np.cross(axis,u/np.linalg.norm(u))
    views=np.array([[np.cos(a)*np.cos(.06),np.sin(a)*np.cos(.06),np.sin(.06)]
                    for a in (-.70,-1.25,2.70)])
    return np.abs((w[5:9,17,:3,:3]@normal)@views.T).mean()


def motion(w,dt):
    rot=w[:,15:18,:3,:3]
    dq=rot[1:]@rot[:-1].transpose(0,1,3,2)
    omega=Rotation.from_matrix(dq.reshape(-1,3,3)).as_rotvec(degrees=True).reshape(-1,3,3)/dt
    # First recovery interval is 4 -> 5. Include the transition into it
    # when measuring angular acceleration and jerk.
    speed=mag(omega[4:])
    accel=np.diff(omega,axis=0)[3:]/dt
    jerk=np.diff(accel,axis=0)/dt
    path=w[:,17,:3,3]
    vel=np.diff(path,axis=0)/dt
    wrist=mag(np.diff(vel,axis=0)[3:]/dt)
    return dict(wrist_deg_s=max(speed[:,2]), elbow_deg_s=max(speed[:,1]),
                upper_deg_s=max(speed[:,0]), peak_accel_deg_s2=mag(accel).max(),
                rms_jerk_deg_s3=np.sqrt(np.mean(mag(jerk)**2)),
                wrist_accel_units_s2=max(wrist), wrist_forward_6=path[6,0],
                prop_gap_units=prop_clearance(w),projected_area=face_area(w))


def evaluate(directory,name,params,ref=None):
    path=clips.base/'clips'/(name+'.vnmclip_c')
    w=quick.build(path,directory/path.name,recovery=params,verbose=False)
    dt=kv.load(path)['m_flDuration']/(len(w)-1)
    m=motion(w,dt)
    if ref is None: ref=(w,m)
    base,b=ref
    assert np.array_equal(w[:5,5:28],base[:5,5:28])
    assert np.array_equal(w[:,20:26],base[:,20:26])
    assert np.max(abs(w[[0,4,-1]]-base[[0,4,-1]]))<ERR
    m['max_shift_units']=mag(w[:,17,:3,3]-base[:,17,:3,3]).max()
    m['grip_error_units']=mag(w[:,4,:3,3]-w[:,17,:3,3]).max()
    # Protect recovery peak speed, spacing, attachment, silhouette and duration.
    # Wrist at sample 6 should linger forward rather than snap back early.
    ok=(m['wrist_deg_s']<=b['wrist_deg_s']*1.04
        and m['elbow_deg_s']<=b['elbow_deg_s']*1.06
        and m['upper_deg_s']<=b['upper_deg_s']*1.06
        and m['prop_gap_units']>=min(4.,b['prop_gap_units'])-.02
        and m['max_shift_units']<12 and m['grip_error_units']<.03)
    weights=dict(wrist_deg_s=.24,elbow_deg_s=.06,upper_deg_s=.06,
                 peak_accel_deg_s2=.18,rms_jerk_deg_s3=.24,wrist_accel_units_s2=.22)
    cost=sum(weight*m[k]/b[k] for k,weight in weights.items())
    return w,m,cost,ok


def tune(directory):
    ref=evaluate(directory,TRAIN,BASE)[:2]
    rows=[]
    best=BASE
    loss=1.
    def trial(candidate):
        w,m,cost,ok=evaluate(directory,TRAIN,candidate,ref)
        accept=bool(ok and cost<loss-.001)
        rows.append(dict(trial=len(rows)+1,lag=candidate[0],hand_lag=candidate[1],
                         penalty=candidate[2],cost=cost,valid=int(ok),keep=int(accept),**m))
        return accept,cost
    trial(BASE)
    scale=1.
    stalled=0
    for _ in range(14):
        start=best
        for i,(lo,hi) in enumerate(LIMITS):
            before=best
            for sign in [1,-1]:
                params=list(before)
                params[i]+=STEP[i]*sign*scale
                if lo<=params[i]<=hi:
                    accept,cost=trial(tuple(params))
                    if accept: best,loss=tuple(params),cost
        if start==best:
            stalled+=1
            scale*=.5
            if stalled==3: break
        else: stalled=0
    # First level animation only. Re-evaluate the same objective under
    # an additional visibility requirement. Preserve the shared recovery
    # for quick 2 and the directional checks.
    first_ref=evaluate(directory,TRAIN,best)[1]
    best_roll=0.
    pulse=[]
    for roll in [0,-10,10,20,30,40,-20,-30,15,25,17.5,22.5,18.75,21.25]:
        w,m,cost,ok=evaluate(directory,TRAIN,(*best,roll),ref)
        # Favor a wider silhouette only within bounded dynamics.
        ok=bool(ok and m['peak_accel_deg_s2']<=ref[1]['peak_accel_deg_s2']*1.05
                and m['rms_jerk_deg_s3']<=ref[1]['rms_jerk_deg_s3']
                and m['projected_area']>=first_ref['projected_area']+.08)
        accept=bool(ok and cost<loss-.001)
        if accept: best_roll,loss=roll,cost
        pulse.append(dict(roll_deg=roll,cost=cost,valid=int(ok),keep=int(accept),**m))
    return (*best,best_roll),rows,pulse


def save(file,rows):
    with file.open('w',newline='') as out:
        wr=csv.DictWriter(out,fieldnames=rows[0],lineterminator='\n')
        wr.writeheader()
        wr.writerows(rows)


def compare(directory,params,names):
    rows=[]
    for name in names:
        old,b,_,_=evaluate(directory,name,BASE)
        w,m,cost,ok=evaluate(directory,name,params,(old,b))
        rows.append(dict(clip=name,version='baseline',cost=1.,valid=1,**b))
        rows.append(dict(clip=name,version='candidate',cost=cost,valid=int(ok),**m))
        print(name,params,round(cost,3),ok)
    return rows


if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--final',action='store_true',help='Include reserved airborne clips')
    args=parser.parse_args()
    with TemporaryDirectory() as tmp:
        work=Path(tmp)
        params,rows,pulse=tune(work)
        print(len(rows),'trials, selected',params)
        save(Path('quick-search.csv'),rows)
        save(Path('quick-twist.csv'),pulse)
        save(Path('quick-scores.csv'),compare(work,params,[TRAIN,*VALIDATE]))
        if args.final:
            assert tuple(params)==quick.RECOVERY, 'Search differs from the released parameters'
            save(Path('quick-holdout.csv'),compare(work,params,FINAL))
