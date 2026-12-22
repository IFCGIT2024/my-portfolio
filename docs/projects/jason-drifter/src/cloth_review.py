"""Repeatable paired jacket tests. Run from a build directory after readback.py.
Pass two build directories (v03 first) to compare one or more held pose sets.
The original coat_fit.py regression remains independent of the decoded audit.
"""
from pathlib import Path
import argparse
import csv
from functools import lru_cache
import numpy as np
import clips
import kv
from coat_fit import fit, garment, V03, TROUSERS

TRAIN = {
    'out_of_combat_stand_idle': [0,45,90],
    'out_of_combat_run_n': [0,3,5,7,9,12,15,17],
    'out_of_combat_run_e': [2,5,9,13,16],
    'melee_hit': [2,3,4,5,7],
    'melee_quick_1': [2,4,6,9],
    'melee_quick_2': [2,4,6,9],
}
REGRESSION = {
    'out_of_combat_run_s': [2,6,11,15],
    'out_of_combat_run_nw': [0,4,9,13],
    'out_of_combat_slow_run_n': [0,4,10,14],
    'melee_in_air_hit': [1,4,7,13],
    'melee_quick_in_air_2': [3,6,8,11],
}
VALIDATION = {
    'out_of_combat_run_w': 7,
    'out_of_combat_crouch_run_ne': 7,
    'melee_hit_down': 7,
    'melee_quick_1_up': 7,
}
# Separate clip families. Evaluate once on a final candidate.
FINAL = {'dash_air_forward': 9, 'jump_ground': 9, 'mantle_64': 9}
SETS = dict(train=TRAIN, regression=REGRESSION, validation=VALIDATION, final=FINAL)
ROOT = Path('models/heroes_wip/drifter/clips')


@lru_cache(None)
def read_clip(file):
    raw = kv.load(file)
    if raw.get('m_bIsAdditive'):
        raise ValueError(f'Additive clip {file} cannot be tested alone')
    return clips.model_space(clips.local_frames(raw), clips.skeleton()[1])


def motion(build, cases, movement, quick):
    labels, poses = [], []
    for name, selection in cases.items():
        layer = 'work'
        if movement and name.startswith(('out_of_combat_run_', 'out_of_combat_stand_', 'out_of_combat_slow_')):
            layer = 'stance'
        if quick and name.startswith('melee_quick'):
            layer = 'optional'
        all_frames = read_clip(build / layer / ROOT / (name + '.vnmclip_c'))
        if isinstance(selection, int):
            selection = np.unique(np.rint(np.linspace(0,len(all_frames)-1,selection)).astype(int))
        labels.extend(f'{name}@{i}' for i in selection)
        poses.append(all_frames[selection])
    return labels, np.concatenate(poses) @ np.linalg.inv(clips.skeleton()[2])


def posed(mesh, ids, mats):
    p, j, w = (mesh[k][ids] for k in ('pos', 'joints', 'weights'))
    out = np.zeros((len(mats),len(p),3))
    for bone in np.unique(j):
        influence = (w * (j == bone)).sum(1)
        if not influence.any():
            continue
        coords = p @ mats[:,bone,:3,:3].transpose(0,2,1) + mats[:,bone,None,:3,3]
        out += coords * influence[None,:,None]
    return out


def surface(mesh, ids):
    # Lump one third of each adjacent triangle's area onto its corner.
    # Drop reversed copies from the two-sided lining.
    f = mesh['faces']
    f = f[np.unique(np.sort(f,axis=1),axis=0,return_index=True)[1]]
    a,b,c = mesh['pos'][f].transpose(1,0,2)
    area = np.linalg.norm(np.cross(b-a,c-a),axis=1)/2
    weights = np.bincount(f.ravel(),weights=np.repeat(area/3,3),minlength=len(mesh['pos']))[ids]
    return weights / weights.sum()


def thighs(mesh, mats):
    centres, radii = [], []
    for start in TROUSERS:
        rings = posed(mesh, np.arange(start,start+18*20), mats).reshape(len(mats),20,18,3)
        # The last angular sample duplicates the first. Keep rings 12..19
        # and halfway centres, matching the approximate legacy thigh extent.
        if not np.allclose(rings[:,:,0], rings[:,:,-1], atol=.001):
            raise ValueError('Re-identify trouser rings after topology change')
        rows = rings[:,12:20,:17]
        centre = rows.mean(2)
        radius = np.linalg.norm(rows-centre[:,:,None,:],axis=-1).mean(-1)
        for t in (0,.5):
            centres.append((1-t)*centre[:,:-1]+t*centre[:,1:])
            radii.append((1-t)*radius[:,:-1]+t*radius[:,1:])
    return np.concatenate(centres,axis=1), np.concatenate(radii,axis=1)


def clearance(coat, proxy):
    c,r = proxy
    gap = np.full(coat.shape[:2],np.inf)
    for i in range(c.shape[1]):
        d = coat-c[:,i,None,:]
        np.minimum(gap,np.sqrt(np.einsum('ijk,ijk->ij',d,d))-r[:,i,None],out=gap)
    return gap


def stats(gap, area, labels):
    depth = np.maximum(0,-gap)
    inside = depth>0
    weighted = inside * area[None,:]
    rate = weighted.sum(1)
    mse = (depth**2) @ area
    # P95 among penetrations, since some cases have fewer than 5% contacts.
    p95 = 0.
    if inside.any():
        ordered = depth[inside].argsort()
        mass = np.cumsum(weighted[inside][ordered])
        p95 = depth[inside][ordered[np.searchsorted(mass,.95*mass[-1])]]
    return dict(poses=len(labels), samples=inside.sum(), area_pct=100*rate.mean(),
                mse=mse.mean(), p95_inside=p95, max_depth=depth.max(),
                worst_mse_pose=labels[np.argmax(mse)], worst_mse=mse.max(),
                deepest_pose=labels[np.argmax(depth.max(1))])


def save(file, rows):
    with open(file,'w',newline='') as out:
        w = csv.DictWriter(out, fieldnames=rows[0])
        w.writeheader()
        for row in rows:
            w.writerow({k:round(float(v),8) if isinstance(v, (float,np.floating)) else v for k,v in row.items()})


def audit(args):
    refs = [dict(np.load(path/'lod0.npz')) for path in args.builds]
    ids = garment(refs[0]['pos'])
    weights = surface(refs[0],ids)
    rows = []
    for role,mesh,path in zip(('baseline','candidate'),refs,args.builds):
        if not np.array_equal(garment(mesh['pos']),ids):
            raise ValueError('Incompatible coat topology')
        for case in args.split:
            for flags in args.layers:
                labels,mats = motion(path, SETS[case], flags[0]=='1', flags[1]=='1')
                gap = clearance(posed(mesh,ids,mats),thighs(mesh,mats))
                rows.append(dict(mesh=role,split=case,movement=flags[0],quick=flags[1],
                                 **stats(gap,weights,labels)))
    save(args.output,rows)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('builds',type=Path,nargs=2,help='Baseline then candidate build directories')
    parser.add_argument('--split',nargs='+',choices=SETS,default=['train','regression','validation'])
    parser.add_argument('--layers',nargs='+',choices=('00','10','01','11'),default=['00','10','01','11'],
                        help='First bit enables movement, second bit enables quick')
    parser.add_argument('--output',default='cloth-audit.csv')
    audit(parser.parse_args())
