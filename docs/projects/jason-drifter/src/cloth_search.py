"""Refine coat weights on 29 designated poses. Use v0.3 build directory as the input."""
import argparse
from cloth_review import (TRAIN, motion, Path, np, save, stats, fit, clips, V03, posed,
                          garment, surface, thighs, clearance)


def search(build,output,stage):
    ref = dict(np.load(build/'lod0.npz'))
    original = dict(np.load(build/'baseline-coat.npz'))
    labels,mats = motion(build,TRAIN,False,True)
    ids = garment(ref['pos'])
    area = surface(ref,ids)
    proxy = thighs(ref,mats)
    n = clips.skeleton()[0]
    f = ref['faces']
    f = np.unique(np.sort(f[np.isin(f,ids).all(1)],axis=1),axis=0)
    f = np.searchsorted(ids,f)
    def face_area(p):
        a,b,c=p[:,f].transpose(2,0,1,3)
        return np.linalg.norm(np.cross(b-a,c-a),axis=-1)/2
    def evaluate(parameters):
        mesh = {k:original[k].copy() for k in ('pos','joints','weights')}
        fit(mesh['pos'],mesh['joints'],mesh['weights'],n,parameters)
        mesh['pos'] = mesh['pos'].astype('f').astype(float)
        w = np.rint(mesh['weights']*255)
        w[:,0] += 255-w.sum(1)
        assert w.min()>=0 and w.max()<=255
        mesh['weights'] = w/255
        world = posed(mesh,ids,mats)
        gap = clearance(world,proxy)
        base_cost = (np.maximum(0,.12-gap)**2 @ area).mean()
        base_cost += .0005 * ((mesh['pos'][ids]-ref['pos'][ids])**2).sum(1).mean()
        base_cost += .025 * ((mesh['weights'][ids,1]-ref['weights'][ids,1])**2).mean()
        if stage != 'tension':
            return base_cost, stats(gap,area,labels)
        rest = face_area(mesh['pos'][None,ids])
        ratio = face_area(world) / np.maximum(rest,.0001)
        w = rest / rest.sum() / len(labels)
        stretched = ((ratio>2)*w).sum()
        compressed = ((ratio<.2)*w).sum()
        cost = base_cost
        cost += 2.0 * (w*(np.maximum(0,ratio-1.8)**2 + np.maximum(0,.4-ratio)**2)).sum()
        return cost, dict(stretched_pct=stretched*100,compressed_pct=compressed*100,**stats(gap,area,labels))
    first = [.95,.895,68.8,1.65,1.8975,.9,.9,4.4]
    best = np.array({'weights': [*V03,0.,0.,6.], 'pattern': [*first,0.,0.],
                     'tension': [*first,-1.2,.75]}[stage])
    order = {'weights': [5,6,0,1,2,7], 'pattern': [8,9,5,6,0,1,2,7],
             'tension': [7,6,1,5,0,2,8,9]}[stage]
    steps = np.array([.06,.07,.25,0,0,.3,.25,.8,.4,.25])
    limits = np.array([[.72,.95],[.58,.895],[67,68.8],[1.65,1.65],[1.8975,1.8975],
                       [-.7,.9],[-.8,.9],[4.,7.6],[-1.2,1.6],[-.8,.75]])
    fields = ['front','back','fade','width','depth','front_curve','back_curve','seam','spread','tip']
    score, metrics = evaluate(best)
    rows = [dict(trial=0,parameter='baseline',accepted=1,loss=score,**dict(zip(fields,best)),**metrics)]
    tested = {tuple(best)}
    stalls = 0
    for epoch in range(12):
        changed = False
        for i in order:
            options = []
            for sign in (1,-1):
                trial = best.copy()
                trial[i] = round(np.clip(best[i]+sign*steps[i],*limits[i]),6)
                if tuple(trial) in tested:
                    continue
                tested.add(tuple(trial))
                loss,metrics = evaluate(trial)
                options.append((loss,len(rows),trial))
                rows.append(dict(trial=len(rows),parameter=fields[i],accepted=0,loss=loss,
                                 **dict(zip(fields,trial)),**metrics))
            if options and min(options)[0] < score-.00002:
                score,index,best = min(options)
                changed = True
                rows[index]['accepted'] = 1
        print(epoch,score,best,flush=True)
        if not changed:
            stalls += 1
            steps *= .5
            if stalls>=2:
                break
        else:
            stalls = 0
    save(output,rows)


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('baseline',type=Path)
    parser.add_argument('stage',choices=['weights','pattern','tension'])
    parser.add_argument('output',type=Path)
    args = parser.parse_args()
    search(args.baseline,args.output,args.stage)
