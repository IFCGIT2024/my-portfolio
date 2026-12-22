"""Fit less crouched noncombat poses on the supplied archive only.

Coordinate search retains each clip's best decoded result, and discards edits
which break rig invariants. Distances are Source model units, angles degrees.
The cost expresses explicit art preferences, not a measurement of game quality.
"""
from pathlib import Path
import csv
from struct import unpack_from,pack_into,pack
import numpy as np
from scipy.spatial.transform import Rotation
import kv, clips
from quick_override import compact_rotation,compress
N,P,REST=clips.skeleton()
INPUT=clips.base/'clips'
OUTPUT=Path("stance/models/heroes_wip/drifter/clips")
FILES=['out_of_combat_stand_idle','out_of_combat_slow_run_n']+[
    'out_of_combat_run_'+d for d in ('n','ne','e','se','s','sw','w','nw','center')]
HAND_ANCHORS=[51,13,17]
ROTATED=[1,2,3,6,7,8,9,11,12,13,15,16,17,19]


def matrix(axis,degrees):
    return Rotation.from_euler(axis,degrees,degrees=True).as_matrix()


def norms(x):
    return np.linalg.norm(x,axis=-1)


def vectors_to(a,b):
    a=a/norms(a)[:,None]; b=b/norms(b)[:,None]
    axis=np.cross(a,b)
    angle=np.arctan2(norms(axis),(a*b).sum(-1))
    return axis*(angle/np.maximum(norms(axis),1e-8))[:,None]


def targets(original,idle):
    xyz=original[:,:,:3,3]
    shoulder=(xyz[:,11]-xyz[:,15]).mean(0)
    yaw=np.degrees(np.arctan2(shoulder[0],shoulder[1]))
    ahead=xyz[:,19,0]-xyz[:,5,0]
    desired=3.5 if idle else 10.
    # The shoulder line retains most of its original twist in directional runs.
    turn=np.clip(yaw*(.51 if idle else .18),-22,22)
    lean=np.clip((ahead.mean()-desired)*2.45,0,20)
    correction=[]
    for sign,arm in ((1,11),(-1,15)):
        d=xyz[:,arm+2]-xyz[:,arm]
        target=np.array([.5,sign*8.,-27.])
        # Steer the mean, retain arm swing, elbow flex and wrist orientation.
        correction.append(vectors_to(d.mean(0)[None],target[None])[0])
    return turn,lean,correction


def candidate(src,original,params,goals):
    turn,lean,correction=goals
    twist,pitch,arm_level,quiet=params
    out=src.copy()
    chest=None
    for i in range(6,10):
        frac=(i-5)/4.
        rot=matrix('z',turn*twist*frac) @ matrix('y',-lean*pitch*frac)
        if chest is None:chest=original[:,5,:3,:3]
        desired=rot @ original[:,i,:3,:3]
        out[:,i,:3,:3]=chest.transpose(0,2,1)@desired
        chest=desired
    # Keep the face directed as authored, independently of the spine adjustment.
    neck=chest @ src[:,18,:3,:3]
    out[:,19,:3,:3]=neck.transpose(0,2,1)@original[:,19,:3,:3]
    for arm,offset in zip((11,15),correction):
        clav=chest@src[:,arm-1,:3,:3]
        authored=original[:,arm,:3,:3]
        mean=Rotation.from_matrix(authored).mean().as_matrix()
        pull=Rotation.from_matrix(mean@authored.transpose(0,2,1)).as_rotvec()
        calm=Rotation.from_rotvec(pull*quiet).as_matrix()
        delta=Rotation.from_rotvec(offset*arm_level).as_matrix()@calm
        out[:,arm,:3,:3]=clav.transpose(0,2,1)@delta@authored
        out[:,arm+2,:3,:3]=original[:,arm+1,:3,:3].transpose(0,2,1)@delta.transpose(0,2,1)@original[:,arm+2,:3,:3]
    # Preserve each helper's original attachment offset.
    world=clips.model_space(out,P)
    for i,anchor in ((1,9),(2,17),(3,13)):
        world[:,i]=world[:,anchor] @ np.linalg.inv(original[:,anchor]) @ original[:,i]
        out[:,i]=np.linalg.inv(world[:,P[i]])@world[:,i]
    return out


# These controls distribute an extra rotation across spine links for the
# in-place noncombat runs, keeping model-space head and arm orientations.
BALANCE=(2.25,.89375)
# Keep the NE and E tilt axes from diverging across the strafe transition.
BLEND_AXES={'out_of_combat_run_e':14.,'out_of_combat_run_ne':-14.}


def balance(local, gain, exponent, axis_turn=0.):
    if not gain:return local
    old=clips.model_space(local,P)
    shift=(old[:,19,:3,3]-old[:,5,:3,3]).mean(0)
    distance=norms(shift[:2])
    excess=distance-10.0
    if excess<.65:return local
    # Counter a small part of the per-frame shift in the horizontal plane.
    # This avoids increasing head sway when the shorter lean is applied.
    movement=old[:,19,:3,3]-old[:,5,:3,3]-shift
    sway=np.column_stack([movement[:,1],-movement[:,0],np.zeros(len(local))])
    tilt=min(14.,gain*excess)
    axis=np.array([shift[1],-shift[0],0.])/distance
    angles=(matrix("z",axis_turn) @ axis)*tilt+sway*.40*min(1.,gain)
    out=local.copy()
    parent=old[:,5,:3,:3]
    for i in range(6,10):
        q=Rotation.from_rotvec(np.radians(angles)*((i-5)/4)**exponent).as_matrix()
        world=q @ old[:,i,:3,:3]
        out[:,i,:3,:3]=parent.transpose(0,2,1) @ world
        parent=world
    for joint in (11,15,19):
        ref=parent @ local[:,P[joint],:3,:3]
        out[:,joint,:3,:3]=ref.transpose(0,2,1) @ old[:,joint,:3,:3]
    world=clips.model_space(out,P)
    for j,anchor in ((1,9),(2,17),(3,13)):
        world[:,j]=world[:,anchor] @ np.linalg.inv(old[:,anchor]) @ old[:,j]
        out[:,j]=np.linalg.inv(world[:,P[j]])@world[:,j]
    return out


def measurements(world):
    xyz=world[:,:,:3,3]
    tips=xyz[:,[13,17]]
    arm=tips-xyz[:,[11,15]]
    spread=xyz[:,11]-xyz[:,15]
    lean=(xyz[:,19,0]-xyz[:,5,0]).mean()
    twist=np.degrees(np.arctan2(spread[:,0].mean(),spread[:,1].mean()))
    forward=np.abs(arm.mean(0)[:,0]).mean()
    lateral=np.abs(arm.mean(0)[:,1]-[8.,-8.]).mean()
    arc=np.sqrt(np.mean(norms(arm-arm.mean(0))**2))
    # Check against the thighs, interpolating between hip and knee.
    thigh=xyz[:,[20,23],None,:]*(1-np.linspace(0,1,5)[None,None,:,None])+xyz[:,[21,24],None,:]*np.linspace(0,1,5)[None,None,:,None]
    clearance=norms(tips[:,:,None,:]-thigh).min()
    return np.array([twist,lean,forward,lateral,arc,clearance])


def cost(obs,baseline,idle):
    twist,lean,forward,lateral,arc,clearance=obs
    objective=np.array([.49 if idle else .82,1,.50 if idle else .62,.72,.69 if idle else .90,1.])*baseline
    objective[1]=min(3.5 if idle else 10,baseline[1])
    objective[5]=min(12.,baseline[5])
    err=obs-objective
    err[5]=min(0,err[5])
    if err[5]<-.8:return 1e6
    return float(((err/[9,4,3,3,max(.35,baseline[4]*.12),.3])**2).sum())


def climb(raw,idle,history):
    src=clips.local_frames(raw)
    original=clips.model_space(src,P)
    goals=targets(original,idle)
    initial=measurements(original)
    best=cost(initial,initial,idle)
    params=np.zeros(4)
    start=best
    caps=np.array([1.,1.,.68,.4 if idle else .165])
    history.append([0,*params,best,'source'])
    for step in [.5,.25,.125,.0625]:
        # Each pass starts at the incumbent. Rejected moves are never retained.
        for _ in range(3):
            gain=False
            for dim in range(4):
                for sign in (1,-1):
                    trial=params.copy()
                    trial[dim]=np.clip(trial[dim]+sign*step*caps[dim],0,caps[dim])
                    if np.array_equal(trial,params):continue
                    world=clips.model_space(candidate(src,original,trial,goals),P)
                    score=cost(measurements(world),initial,idle)
                    accept=score<best-1e-5
                    history.append([len(history),*trial,score,'keep' if accept else 'reject'])
                    if accept:
                        best,params=score,trial
                        gain=True
            if not gain:break
    return candidate(src,original,params,goals),start,best,params


def encode(d,raw,loc,a,b,local):
    """Preserve the KV3 layout, replacing packed rotation and helper samples in place."""
    h=list(unpack_from('<30I',d))
    assert h[14]==1 and h[13]==h[19]+h[21] and h[6]>>16==16384
    assert b[-4-h[17]:-h[17]]==d[-4:]==b'\x00\xdd\xee\xff'
    blob=bytearray(raw['m_compressedPoseData'])
    data=np.frombuffer(blob,dtype='<u2').reshape((len(local),-1))
    for i in ROTATED:
        track=raw['m_trackCompressionSettings'][i]
        offset=track['m_nTrackReadOffset']
        assert not track['m_bIsRotationStatic'] and track['m_bIsScaleStatic']
        data[:,offset:offset+3]=compact_rotation(local[:,i,:3,:3])
        if i in (1,2,3):
            assert not track['m_bIsTranslationStatic']
            x=local[:,i,:3,3]
            low=x.min(0);span=np.maximum(np.ptp(x,axis=0),.1)
            for j,v in enumerate('XYZ'):
                for k,num in (('m_flRangeStart',low[j]),('m_flRangeLength',span[j])):
                    buf,off,fmt=loc['m_trackCompressionSettings',i,'m_translationRange'+v,k]
                    pack_into('<'+fmt,buf,off,num)
            data[:,offset+3:offset+6]=np.rint((x-low)/span*65535).clip(0,65535)
    blocks=[compress(blob[j:j+16384]) for j in range(0,len(blob),16384)]
    assert len(blocks)*2==h[17]
    pack_into('<%dH'%len(blocks),b,len(b)-h[17],*[len(x) for x in blocks])
    ca,cb=compress(a),compress(b)
    h[19]=len(ca);h[21]=len(cb);h[13]=len(ca)+len(cb)
    return pack('<30I',*h)+ca+cb+b''.join(blocks)+d[-4:]


def verify_stance(src,dst):
    src=Path(src);dst=Path(dst)
    assert src.stem in FILES and src.name==dst.name
    assert list(kv.blocks(src))[:-1]==list(kv.blocks(dst))[:-1]
    assert unpack_from('<I',dst.read_bytes())[0]==dst.stat().st_size
    old,new=kv.load(src),kv.load(dst)
    assert {k for k in old if old[k]!=new[k]}<={'m_trackCompressionSettings','m_compressedPoseData'}
    original=clips.local_frames(old)
    updated=clips.local_frames(new)
    fixed=[i for i in range(len(N)) if i not in ROTATED]
    assert np.isfinite(updated).all() and np.array_equal(original[:,fixed],updated[:,fixed])
    assert np.array_equal(original[:,5:,:3,3],updated[:,5:,:3,3])
    a,b=clips.model_space(original,P),clips.model_space(updated,P)
    assert np.array_equal(a[:,20:26],b[:,20:26])
    assert np.allclose(a[:,19,:3,:3],b[:,19,:3,:3],atol=.00085)
    assert np.max(np.abs(b[:,[2,3,4],:3,3]-b[:,HAND_ANCHORS,:3,3]))<.055
    # A closed source loop must remain closed after the packed transform round trip.
    if np.allclose(a[0],a[-1],atol=.001):
        assert np.allclose(b[0],b[-1],atol=.001)
    else:
        assert np.max(abs(b[0]-b[-1]))<1.33*np.max(abs(a[0]-a[-1]))+.03
    idle=src.stem.endswith('idle')
    x,y=measurements(a),measurements(b)
    shift=cost(y,x,idle)
    assert shift<cost(x,x,idle)*.995
    return x,y,shift


def build(path,folder=OUTPUT):
    data=bytearray(path.read_bytes())
    entry=8+unpack_from('<I',data,8)[0]+(unpack_from('<I',data,12)[0]-1)*12
    tag,ofs,length=unpack_from('<4sII',data,entry)
    start=entry+4+ofs
    assert tag==b'DATA' and start+length==len(data)
    d=bytes(data[start:])
    raw,loc,a,b=kv.unpack(d)
    history=[]
    target,initial,score,params=climb(raw,path.stem.endswith('idle'),history)
    target=balance(target,*BALANCE,BLEND_AXES.get(path.stem,0.))
    blob=encode(d,raw,loc,a,b,target)
    pack_into('<I',data,entry+8,len(blob));pack_into('<I',data,0,start+len(blob))
    data[start:]=blob
    # Verify a staging copy before replacing the incumbent file.
    from tempfile import TemporaryDirectory
    folder.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory(dir=folder.parent) as stage:
        trial=Path(stage)/path.name;trial.write_bytes(data)
        before,after,final=verify_stance(path,trial)
        assert np.allclose(clips.local_frames(kv.load(trial)),target,atol=.003)
        trial.replace(folder/path.name)
    print(path.stem,'cost',round(initial,3),round(final,3),'terms',before.round(2),after.round(2),params,flush=True)
    return [path.stem,initial,final,*params,*before,*after],[[path.stem,*row] for row in history]


def main():
    out=Path('kit');out.mkdir(exist_ok=True)
    with (out/'posture-scores.csv').open('w',newline='') as f, (out/'posture-search.csv').open('w',newline='') as g:
        w=csv.writer(f);log=csv.writer(g)
        fields=['square','rise','arms','damping']
        metrics=['twist_deg','head_ahead','arm_fore_aft','arm_side_error','arm_sway_rms','wrist_thigh_min']
        w.writerow(['clip','source_cost','decoded_cost',*fields,*['source_'+k for k in metrics],*['decoded_'+k for k in metrics]])
        log.writerow(['clip','iteration',*fields,'cost','decision'])
        for name in FILES:
            row,records=build(INPUT/(name+'.vnmclip_c'))
            w.writerow(row);log.writerows(records)

if __name__=='__main__':main()
