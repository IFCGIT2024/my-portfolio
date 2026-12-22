"""Compare selected fits at float32 positions and 8-bit joint weights.
Run in a build directory with the original motion layers available in BASELINE.
"""
from pathlib import Path
import argparse
import numpy as np
import clips
from coat_fit import V03, WINNER, fit, garment
from cloth_review import TRAIN, VALIDATION, REGRESSION, surface, motion, posed, thighs, clearance, stats, save


def measure(baseline, output):
    ref = dict(np.load(baseline/'lod0.npz'))
    original = dict(np.load(baseline/'baseline-coat.npz'))
    ids = garment(ref['pos'])
    area = surface(ref,ids)
    f = ref['faces']
    f = np.unique(np.sort(f[np.isin(f,ids).all(1)],axis=1),axis=0)
    faces = np.searchsorted(ids,f)
    def face_area(p):
        a,b,c = p[:,faces].transpose(2,0,1,3)
        return np.linalg.norm(np.cross(b-a,c-a),axis=-1)/2

    weights_fit = (.95,.895,68.8,1.65,1.8975,.9,.9,4.4)
    rear_fit = (.95,.58,68.8,1.65,1.8975,.9,.9,5.2)
    candidates = {
        'v0.3': V03,
        'weights': weights_fit,
        'pattern': (*weights_fit,-1.2,.75),
        'rear control': (.95,.685,68.8,1.65,1.8975,.9,0.,6.,0.,.75),
        'tension': (*rear_fit,-1.2,.75),
        'neutral opening': (*rear_fit,0.,.75),
        'wider opening': WINNER
    }
    rows = []
    for split, cases in [('train', TRAIN), ('regression', REGRESSION), ('validation', VALIDATION)]:
        labels, mats = motion(baseline, cases, True, True)
        proxy = thighs(ref,mats)
        for label, params in candidates.items():
            mesh = {k:original[k].copy() for k in ('pos','joints','weights')}
            fit(mesh['pos'],mesh['joints'],mesh['weights'],clips.skeleton()[0],params)
            mesh['pos'] = mesh['pos'].astype('f').astype(float)
            w = np.rint(mesh['weights']*255)
            w[:,0] += 255-w.sum(1)
            assert w.min()>=0 and w.max()<=255
            mesh['weights'] = w/255
            world = posed(mesh,ids,mats)
            rest = face_area(mesh['pos'][None,ids])
            ratio = face_area(world) / np.maximum(rest,.0001)
            frac = rest / rest.sum() / len(labels)
            row = dict(mesh=label,split=split,movement=1,quick=1,
                       **stats(clearance(world,proxy),area,labels),
                       stretched_pct=100*(frac*(ratio>2)).sum(),
                       compressed_pct=100*(frac*(ratio<.2)).sum())
            rows.append(row)
    save(output,rows)


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('baseline',type=Path)
    parser.add_argument('output',type=Path)
    args = parser.parse_args()
    measure(args.baseline,args.output)
