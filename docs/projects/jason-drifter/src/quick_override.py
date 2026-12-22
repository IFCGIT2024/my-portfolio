"""Create an optional right-hand animation test for this Drifter VPK only.
Runs from the workspace with the source resources unpacked into work/.
The source animation tracks stay in place. Files are written under optional/.
"""
from pathlib import Path
from struct import pack, unpack_from, pack_into
import ctypes
import re
import numpy as np
from scipy.spatial.transform import Rotation
import clips
import kv

def transition(a, b, weights):
    """Spherical interpolation with a continuous branch over the sequence."""
    rot = Rotation.from_matrix(b @ a.transpose(0,2,1))
    q = rot.as_quat()
    for index in range(1,len(q)):
        if q[index] @ q[index-1] < 0:
            q[index] *= -1
    if q[np.argmax(weights),3] < 0:
        q *= -1
    size = np.linalg.norm(q[:,:3],axis=1)
    angle = 2 * np.arctan2(size,q[:,3])
    axis = q[:,:3] / np.maximum(size[:,None], 1e-12)
    return Rotation.from_rotvec(axis * (angle*weights)[:,None]).as_matrix() @ a

def poses(raw, donor, name, recovery=None):
    """Use Drifter's right quick motion. Keep body placement, gait and gaze."""
    names, parents, _ = clips.skeleton()
    src = clips.local_frames(raw)
    world = clips.model_space(src, parents)
    target = src.copy()
    frames = np.arange(len(src))
    ref = clips.local_frames(donor)[np.minimum(frames, donor['m_nNumFrames']-1)]
    refworld = clips.model_space(ref, parents)
    def ease(x):
        x=np.clip(x,0,1)
        return x*x*(3-2*x)
    mix = ease(frames/3) * ease((16-frames)/10)
    # Adapt donor trunk yaw to the original stance, distributing the change over the back.
    def yaw(m):
        return np.arctan2(m[:,1,1],m[:,0,1])
    rel = yaw(refworld[:,9])-yaw(world[:,5])
    limit = np.radians(80)
    wish = yaw(world[:,5]) + np.clip(rel,-limit,limit)
    turn = wish - yaw(world[:,9])
    for i in range(6,10):
        end = Rotation.from_euler('z',turn[:,None]*mix[:,None]*((i-5)/4)).as_matrix() @ world[:,i,:3,:3]
        start = world[:,5,:3,:3] if i==6 else last
        target[:,i,:3,:3] = start.transpose(0,2,1) @ end
        last = end
    for i in range(10,18):
        target[:,i,:3,:3] = transition(src[:,i,:3,:3],ref[:,i,:3,:3],mix)
    # The unedited head's world orientation is restored through the neck + head pair.
    inverse_turn = Rotation.from_euler('z',-turn[:,None]*mix[:,None]).as_matrix()
    for i in (19,18):
        if raw['m_trackCompressionSettings'][i]['m_bIsRotationStatic']:
            continue
        parent = world[:,parents[i],:3,:3]
        target[:,i,:3,:3] = parent.transpose(0,2,1) @ inverse_turn @ world[:,i,:3,:3]
        break
    # Correct arm orientation for the donor's different torso angle near the quick pose.
    rotated = clips.model_space(target,parents)
    shoulder = rotated[:,14,:3,:3]
    delta = ease((frames-2)/2)*ease((11-frames)/5)*np.clip(yaw(refworld[:,9])-wish,0,np.radians(47))
    adjust = Rotation.from_euler('z',delta[:,None]).as_matrix()
    target[:,15,:3,:3] = shoulder.transpose(0,2,1) @ adjust @ rotated[:,15,:3,:3]
    target = shape_motion(target, src, raw, name)
    if recovery is None:
        recovery = RECOVERY
    if any(recovery):
        refine_recovery(target, parents, name, *recovery)
    new_world=clips.model_space(target,parents)
    # Carry helper transforms relative to their corresponding wrist and chest.
    for i,anchor in [(1,9),(2,17),(3,13)]:
        new_world[:,i] = new_world[:,anchor] @ np.linalg.inv(world[:,anchor]) @ world[:,i]
        target[:,i] = np.linalg.inv(new_world[:,parents[i]]) @ new_world[:,i]
    assert np.allclose(target[[0,-1]],src[[0,-1]],atol=.0001)
    return target

def rotation_track(times, samples, frames):
    """Continuous quaternion path with soft approach and exit."""
    from scipy.interpolate import CubicSpline
    q = Rotation.from_matrix(samples).as_quat()
    for i in range(1,len(q)):
        if q[i]@q[i-1]<0:q[i]*=-1
    fit=CubicSpline(times,q,axis=0,bc_type='clamped')
    return Rotation.from_quat(fit(frames)).as_matrix()

def orient(base,local,direction):
    a=base@local
    b=np.asarray(direction)/np.linalg.norm(direction)
    axis=np.cross(a,b)
    angle=np.arctan2(np.linalg.norm(axis),a@b)
    return Rotation.from_rotvec(axis*(angle/(np.linalg.norm(axis)+1e-12))).as_matrix()@base

def shape_motion(target, src, raw, name):
    names,parents,rest=clips.skeleton()
    ref=clips.model_space(target,parents)
    model=ref.copy()
    second=name.endswith('_2')
    airborne='air' in name
    directional=name.endswith(('_up','_down'))
    pitch=1 if name.endswith('_up') else -1 if name.endswith('_down') else 0
    end=20 if directional else 16
    frames=np.arange(end+1)
    def rz(yaw):return Rotation.from_euler('z',yaw,degrees=True).as_matrix()
    def ry(pitch):return Rotation.from_euler('y',pitch,degrees=True).as_matrix()
    # Smooth visible bones in model space, protecting fixed local tracks.
    for bone in range(6,20):
        parent=parents[bone]
        if raw['m_trackCompressionSettings'][bone]['m_bIsRotationStatic'] and bone!=17:
            model[frames,bone,:3,:3]=model[frames,parent,:3,:3]@src[frames,bone,:3,:3]
            continue
        keys = [0,2,4,7,11,14,17,20] if directional else [0,2,4,7,11,16]
        if bone in (6,7,8,9,10,11,12,13,14,18,19):
            values=ref[keys,bone,:3,:3].copy()
            if bone in (11,12,13): 
                values[1]=rotation_track([0,4],ref[[0,4],bone,:3,:3],[2])[0]
        elif bone in (15,16):
            keys = [0,2,4,7,11,14,17,20] if directional else [0,2,4,7,11,16]
            values=ref[keys,bone,:3,:3].copy()
            values[1]=ry(-12 if not second else 19)@values[1]
            values[2]=rz(7 if not second else 15)@ry((10 if second else -6)-pitch*19+(8 if airborne else 0))@values[2]
            values[3]=rz(16 if not second else 6)@ry((0 if not second else -9))@values[3]
        else:
            keys = [0,2,4,7,11,14,17,20] if directional else [0,2,4,7,11,16]
            values=ref[keys,bone,:3,:3].copy()
            # Hand orientation follows a distinct silhouette for each clip.
            axis=np.array([.24,-.55,-.85])
            axis=rest[17,:3,:3].T@(axis/np.linalg.norm(axis))
            dirs=([[.39,-.83,-.37],[.65,.68,.28],[.79,.5,-.53],[.32,-.18,-.93]]
                  if second else [[.48,-.81,.2],[.62,.72,-.33],[.38,.27,-.9],[.32,-.18,-.93]])
            if directional:
                dirs=[[.65,-.5,.43],[.62,.72,.48*pitch],[.65,.3,-.74],[.4,-.18,-.93],[.26,-.5,-.85],[.62,-.47,-.6]]
            elif airborne:
                dirs[1][2]-=.24
                dirs[2][1]-=.21
            for i,d in enumerate(dirs,1):values[i]=orient(values[i],axis,d)
        if bone>=14 and bone<=17:
            keys[1]=1.73 if directional else 1.57
            if directional:
                # The vertical aim clips begin in a different stance. Ease their approach.
                mid=rotation_track([0,4],values[[0,2]],[keys[1]])[0]
                values[1]=transition(mid[None],values[1:2],np.array([.61]))[0]
                if bone in (15,16) and pitch>0:
                    values[3]=ry(-18)@values[3]
                if bone==17 and pitch>0:
                    values[3]=ry(-12)@values[3]
        model[frames,bone,:3,:3]=rotation_track(keys,values,frames)
        target[frames,bone,:3,:3]=model[frames,parent,:3,:3].transpose(0,2,1)@model[frames,bone,:3,:3]
    return target


# Recovery parameters selected with quick_trials.py on the first grounded clip.
RECOVERY = (0.3125, -0.09375, 0.25, 20.)

def refine_recovery(target, parents, name, lag, hand_lag, penalty, roll=0.):
    """Retime only the right arm after the action pose, then soften the return.

    Work in model space so the forearm and hand have independent curves.
    Keep the action, original ending and preceding two samples as hard anchors.
    The helper tracks are reconstructed from the resulting wrists in poses().
    """
    from scipy.interpolate import CubicSpline
    end=20 if name.endswith(('_up','_down')) else 16
    world=clips.model_space(target,parents)
    times=np.arange(2,min(end+3,len(target)))
    free=(times>4)&(times<end)
    # Lag fades out well before the transition back to the source motion.
    phase=np.maximum(0,times-4)/3.
    ease=phase*np.exp(1-phase)*np.clip((end-times)/(end-10),0,1)
    # Small least-squares problem with bounded ends. Penalize discrete
    # acceleration and jerk of the continuous unit-quaternion path.
    ident=np.eye(len(times))
    d2=np.diff(ident,n=2,axis=0)
    d3=np.diff(d2,axis=0)
    system=ident+penalty*(d2.T@d2+.5*d3.T@d3)
    for bone,offset in ((15,lag),(16,lag),(17,hand_lag)):
        q=Rotation.from_matrix(world[times,bone,:3,:3]).as_quat()
        for i in range(1,len(q)):
            if q[i]@q[i-1]<0: q[i]*=-1
        rhs=CubicSpline(times,q,axis=0)(times-offset*ease)
        if bone==17 and roll and end==16 and name.endswith('_1'):
            # The level clips otherwise turn edge-on through recovery. A
            # short twist around the existing prop axis keeps its heading.
            phase=(times[free]-4)/3.
            pulse=phase**2*np.exp(2*(1-phase))*np.clip((end-times[free])/5.,0,1)
            axis=np.array([.24,-.55,-.85])
            axis=clips.skeleton()[2][17,:3,:3].T@(axis/np.linalg.norm(axis))
            twist=Rotation.from_rotvec(np.outer(pulse*roll,axis),degrees=True)
            rhs[free]=(Rotation.from_quat(rhs[free])*twist).as_quat()
        q[free]=np.linalg.solve(system[free][:,free],
                                rhs[free]-system[free][:,~free]@q[~free])
        ids=times[free]
        world[ids,bone,:3,:3]=Rotation.from_quat(q[free]).as_matrix()
        target[ids,bone,:3,:3]=(world[ids,parents[bone],:3,:3].transpose(0,2,1)
                                 @world[ids,bone,:3,:3])

def compact_rotation(basis):
    quat = Rotation.from_matrix(basis).as_quat()
    omit = np.abs(quat).argmax(axis=1)
    mask = np.arange(4)[None,:] == omit[:,None]
    data = (quat * np.sign(quat[mask])[:,None])[~mask].reshape(-1,3)
    result = np.rint((data/np.sqrt(2) + .5)*32767).clip(0,32767).astype('<u2')
    result[:,0] |= ((omit>>1)<<15).astype('<u2')
    result[:,1] |= ((omit&1)<<15).astype('<u2')
    return result

def compress(data):
    source = bytes(data)
    sink = ctypes.create_string_buffer(kv.lz.LZ4_compressBound(len(source)))
    n = kv.lz.LZ4_compress_default(source,sink,len(source),len(sink))
    assert n>0
    return sink.raw[:n]

def encode(d, raw, loc, a, b, sample):
    def put(key,value):
        buf, offset, fmt = loc[key]
        pack_into('<'+fmt,buf,offset,value)
    h=list(unpack_from('<30I',d))
    assert h[14]==1 and h[17]==2 and h[13]==h[19]+h[21]
    assert b[-6:-2]==d[-4:]==b'\x00\xdd\xee\xff'
    tracks = raw['m_trackCompressionSettings']
    start = len(b)-10-h[10]
    flags = [m.start()+start for m in re.finditer(rb'[\x0d\x0e]{3}',b[start:-10])]
    assert len(flags)==len(tracks)
    data = np.frombuffer(raw['m_compressedPoseData'],dtype='<u2').reshape(len(sample),-1)
    cols = []
    changed = {1,2,3,6,7,8,9,10,11,12,13,14,15,16,17,18,19}
    width = 0
    for i,track in enumerate(tracks):
        key = ('m_trackCompressionSettings',i)
        original = track['m_nTrackReadOffset']
        assert track['m_bIsScaleStatic']
        assert all(b[flags[i]+j]==(13 if track['m_bIs'+k+'Static'] else 14) for j,k in enumerate(('Rotation','Translation','Scale')))
        if width != original:
            put(key+('m_nTrackReadOffset',),width)
        if i==17 and track['m_bIsRotationStatic']:
            # The original resting wrist had a single quaternion. Add samples to this track.
            b[flags[i]]=14
        if not track['m_bIsRotationStatic'] or i==17:
            cols.append(compact_rotation(sample[:,i,:3,:3]) if i in changed else data[:,original:original+3])
            width += 3
            if not track['m_bIsRotationStatic']:
                original += 3
        if not track['m_bIsTranslationStatic']:
            if i in [1,2,3]:
                xyz=sample[:,i,:3,3]
                low=xyz.min(axis=0)
                size=np.maximum(np.ptp(xyz,axis=0),.1)
                for c,letter in enumerate('XYZ'):
                    put(key+('m_translationRange'+letter,'m_flRangeStart'),low[c])
                    put(key+('m_translationRange'+letter,'m_flRangeLength'),size[c])
                cols.append(np.rint((xyz-low)/size*65535).clip(0,65535).astype('<u2'))
            else:
                cols.append(data[:,original:original+3])
            width += 3
    for i in range(len(sample)):
        put(('m_compressedPoseOffsets',i),i*width)
    blob = np.hstack(cols).astype('<u2').tobytes()
    assert len(blob)==width*2*len(sample)<=16384
    end = compress(blob)
    h[15]=len(blob)
    pack_into('<I',b,len(b)-10,len(blob))
    pack_into('<H',b,len(b)-2,len(end))
    a1,b1=compress(a),compress(b)
    h[19],h[21]=len(a1),len(b1)
    h[13]=len(a1)+len(b1)
    return pack('<30I',*h)+a1+b1+end+d[-4:]

def build(path,destination,recovery=None,verbose=True):
    data = bytearray(path.read_bytes())
    directory=8+unpack_from('<I',data,8)[0]
    entry = directory+2*12
    cid,rel,length=unpack_from('<4sII',data,entry)
    pos=entry+4+rel
    assert cid==b'DATA' and pos+length==len(data)
    d=bytes(data[pos:])
    raw,loc,a,b=kv.unpack(d)
    donorname = 'melee_quick_2_down' if '_down.' in path.name else 'melee_quick_2_up'
    donor = kv.load(clips.base/'clips'/(donorname+'.vnmclip_c'))
    target = poses(raw,donor,path.stem,recovery)
    replacement = encode(d,raw,loc,a,b,target)
    pack_into('<I',data,entry+8,len(replacement))
    pack_into('<I',data,0,pos+len(replacement))
    data[pos:]=replacement
    destination.write_bytes(data)
    new=kv.load(destination)
    assert all(new[k]==v for k,v in raw.items() if k not in ['m_trackCompressionSettings','m_compressedPoseData','m_compressedPoseOffsets'])
    names,parents,rest=clips.skeleton()
    old=clips.local_frames(raw)
    test=clips.local_frames(new)
    assert np.allclose(test,target,atol=.003)
    assert np.array_equal(old[:,[0,5,*range(20,79)]],test[:,[0,5,*range(20,79)]])
    world=clips.model_space(test,parents)
    original=clips.model_space(old,parents)
    assert np.allclose(world[[0,-1]],original[[0,-1]],atol=.03)
    assert np.allclose(world[:,2,:3,3],world[:,51,:3,3],atol=.03)
    assert np.allclose(world[:,3,:3,3],world[:,13,:3,3],atol=.03)
    assert np.allclose(world[:,4,:3,3],world[:,17,:3,3],atol=.03)
    if not verbose: return world
    print(path.name,len(data),'old',original[4,[13,17],0,3].round(2),'new',world[4,[13,17],0,3].round(2))
    print('x',world[:17,17,0,3].round(1))
    print('y',world[:17,17,1,3].round(1))
    print('z',world[:17,17,2,3].round(1))
    return world

if __name__=='__main__':
    output = Path('optional/models/heroes_wip/drifter/clips')
    output.mkdir(parents=True, exist_ok=True)
    for f in sorted((clips.base/'clips').glob('melee_quick*.vnmclip_c')):
        if f.stem in ['melee_quick_2_down','melee_quick_2_up']:
            continue
        world=build(f,output/f.name)
