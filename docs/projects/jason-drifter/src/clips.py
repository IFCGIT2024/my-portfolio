"""Drifter AnimGraph 2 clip inspection. Pose arrays use 4 x 4 column-vector transforms.
Layout cross-checked against ValveResourceFormat's ModelAnimation2/AnimationClip.cs.
Only the main skeleton is sampled. No external animation graph, blending, IK or root traversal.
"""
from pathlib import Path
from functools import lru_cache
import csv
import numpy as np
from scipy.spatial.transform import Rotation
import kv

base = Path("work/models/heroes_wip/drifter")

def qdecode(sample):
    """Three unsigned 15-bit samples and a missing-component index."""
    idx = ((sample[:,0] >> 15) << 1) + (sample[:,1] >> 15)
    vals = ((sample & 32767).astype(float) / 32767 - 0.5) * np.sqrt(2)
    extra = np.sqrt(np.maximum(0, 1 - np.sum(vals**2, axis=1)))
    insertion = np.arange(4)[None,:] == idx[:,None]
    quat = np.empty((len(sample),4))
    quat[insertion] = extra
    quat[~insertion] = vals.ravel()
    return quat

def matrices(xyz, quat, scale):
    out = np.zeros((*xyz.shape[:-1],4,4))
    rot = Rotation.from_quat(quat.reshape(-1,4)).as_matrix().reshape(*xyz.shape[:-1],3,3)
    out[...,:3,:3] = rot * scale[...,None,None]
    out[...,:3,3] = xyz
    out[...,3,3] = 1
    return out

def model_space(local, parents):
    result = np.empty_like(local)
    ready = set()
    def resolve(i):
        if i not in ready:
            p = parents[i]
            if not (0 <= p < len(parents)):
                result[...,i,:,:] = local[...,i,:,:]
            else:
                resolve(p)
                result[...,i,:,:] = result[...,p,:,:] @ local[...,i,:,:]
            ready.add(i)
    for i in range(len(parents)):
        resolve(i)
    return result

@lru_cache(maxsize=1)
def skeleton():
    raw = kv.load(base / 'drifter.vnmskel_c')
    names = list(raw['m_boneIDs'])
    parents = np.array(raw['m_parentIndices'],int)
    bone = np.asarray(raw['m_parentSpaceReferencePose'],float)
    rest = matrices(bone[:,:3],bone[:,4:],bone[:,3])
    return names, parents, model_space(rest,parents)

def local_frames(raw):
    count = int(raw["m_nNumFrames"])
    track = raw['m_trackCompressionSettings']
    values = np.frombuffer(bytes(raw['m_compressedPoseData']), dtype='<u2')
    offsets = np.asarray(raw['m_compressedPoseOffsets'],int)
    assert len(offsets)==count
    tr = np.empty((count,len(track),3))
    rot = np.empty((count,len(track),4))
    sc = np.empty((count,len(track)))
    pos = 0
    for i,cd in enumerate(track):
        if cd['m_bIsRotationStatic']:
            rot[:,i] = cd['m_constantRotation']
        else:
            rot[:,i] = qdecode(values[offsets[:,None] + pos + np.arange(3)])
            pos += 3
        for axis, letter in enumerate("XYZ"):
            lim = cd['m_translationRange'+letter]
            tr[:,i,axis] = lim['m_flRangeStart']
            if not cd['m_bIsTranslationStatic']:
                tr[:,i,axis] += (values[offsets+pos] / 65535.0) * lim['m_flRangeLength']
                pos += 1
        sc[:,i] = cd['m_scaleRange']['m_flRangeStart']
        if not cd['m_bIsScaleStatic']:
            sc[:,i] += (values[offsets+pos]/65535.0) * cd['m_scaleRange']['m_flRangeLength']
            pos += 1
    assert np.all(np.diff(offsets)>=pos) and offsets[-1]+pos <= len(values)
    return matrices(tr,rot,sc)

def sample(name):
    names, parents, rest = skeleton()
    raw = kv.load(base / 'clips' / (name+'.vnmclip_c'))
    loc = local_frames(raw)
    if raw.get("m_bIsAdditive"):
        raise ValueError("additive animation needs base pose")
    assert len(names)==loc.shape[1]
    times = np.linspace(0,raw["m_flDuration"],len(loc))
    return names, model_space(loc,parents), times, raw

def inventory(outdir=Path("kit")):
    """Summarize the actual uploaded motion data. Frame numbers are zero-based.
    Wrist coordinates are measured in unblended model space, +X facing forward.
    The preview frame is the forwardmost wrist pose of the moving arm, not hit timing.
    """
    outdir.mkdir(exist_ok=True)
    rows = []
    series = []
    for path in sorted((base/'clips').glob('melee_*.vnmclip_c')):
        name = path.stem
        names, transforms, times, data = sample(name)
        assert np.isfinite(transforms).all()
        assert np.allclose(np.diff(times),1/30,atol=.00001)
        hands = transforms[:,:,:3,3][:,[names.index('hand_L'), names.index('hand_R')]]
        phase = next(word for word in ("quick","hit","dash","start") if word in name)
        hand, frame, time = "","",""
        if phase in ("quick","hit"):
            frame, n = np.unravel_index(hands[:,:,0].argmax(), hands.shape[:2])
            hand = "hand_L" if n==0 else "hand_R"
            time = round(float(times[frame]),6)
        cues = []
        for item in data['m_events']:
            label = item.get("m_animEventClassName") or item.get("m_name") or item['_class']
            event_frame = item["m_flStartTime"]["m_flValue"] * (len(times)-1)
            cues.append(f"{label} @ {event_frame:g}")
        rows.append([path.name,phase,"air" if "in_air" in name else "ground",
                     "up" if name.endswith("_up") else "down" if name.endswith("_down") else "level",
                     len(times),round(float(times[-1]),6),hand,frame,time," | ".join(cues)])
        for f, t in enumerate(times):
            series.append([path.name,f,round(float(t),6),*hands[f].ravel().round(4)])
    with (outdir/'melee.csv').open('w',newline='') as out:
        writer = csv.writer(out)
        writer.writerow(['clip','phase','state','direction','frame_count','duration_seconds',
                         'forwardmost_wrist_on_quick_or_hit','preview_frame_zero_based','preview_seconds',
                         'authored_events_at_zero_based_frame'])
        writer.writerows(rows)
    with (outdir/'melee-wrists.csv').open('w',newline='') as out:
        writer = csv.writer(out)
        writer.writerow(['clip','frame_zero_based','seconds','hand_L_x','hand_L_y','hand_L_z','hand_R_x','hand_R_y','hand_R_z'])
        writer.writerows(series)
    print(f"{len(rows)} clips and {len(series)} frame samples written to {outdir}")

if __name__=="__main__":
    inventory()
