"""Run in a completed v04 build with the v03 build directory as argument."""
import json
import sys
from pathlib import Path

import numpy as np
import clips
import kv
import view
from readback import unpack_model
from verify import read

ROOT = 'models/heroes_wip/drifter/'
MODEL = ROOT + 'drifter.vmdl_c'
PARTS = [('Drifter', 'mod', 4), ('Movement', 'stance', 11),
         ('Quick-Swing', 'optional', 6), ('Portraits', 'portrait', 7)]
NAMES, PARENTS, REST = clips.skeleton()
TEX = np.zeros((2048, 2048, 3), 'u1')


def packages(base):
    seen, summary = set(), {}
    for label, folder, count in PARTS:
        src = Path('Jason-' + label + '-v04.vpk')
        old = read(base / src.name.replace('-v04.', '-v03.'))
        new = read(src)
        assert new.keys() == old.keys() and len(new) == count, label
        for key, payload in new.items():
            path = Path(key)
            assert not path.is_absolute() and '..' not in path.parts and '\\' not in key
            assert key == path.as_posix() and key.casefold() not in seen, key
            seen.add(key.casefold())
            assert (Path(folder) / key).read_bytes() == payload
            if key == MODEL:
                assert (base / folder / key).read_bytes() == old[key]
        summary[label] = dict(files=count, changed_vs_v03=sum(new[k] != old[k] for k in new))
    return dict(unique_paths=len(seen), path_collisions=0, paths_match_v03=True, packages=summary)


def sample_pose(folder, name, frame):
    raw = kv.load(Path(folder) / ROOT / 'clips' / (name + '.vnmclip_c'))
    assert not raw.get('m_bIsAdditive')
    return clips.model_space(clips.local_frames(raw)[frame], PARENTS)


def inspect(path, level, mesh):
    i = 3 * level
    meta = kv.load(path)
    g = kv.load(path, 'CTRL')['embedded_meshes'][i]
    assert meta['m_refLODGroupMasks'][i] == 1 << level
    assert g['m_nMeshIndex'] == i
    obj = kv.unpack(list(kv.blocks(path))[g['m_nDataBlock']][1])[0]
    scene = obj['m_sceneObjects'][0]
    draw = scene['m_drawCalls'][0]
    assert draw['m_nBaseVertex'] == draw['m_nStartIndex'] == 0
    p, n, uv, j, w, f = (mesh[k] for k in ('pos', 'norm', 'uv', 'joints', 'weights', 'faces'))
    assert all(np.isfinite(a).all() for a in mesh.values())
    assert len(p) == draw['m_nVertexCount'] and 3*len(f) == draw['m_nIndexCount']
    assert np.array_equal(np.unique(f), np.arange(len(p)))
    assert np.all(p >= scene['m_vMinBounds']) and np.all(p <= scene['m_vMaxBounds'])
    assert 0 <= uv.min() and uv.max() <= 1
    unit_error = abs(np.linalg.norm(n, axis=1) - 1).max()
    sum_error = abs(w.sum(1) - 1).max()
    assert unit_error < 1e-6 and sum_error < 1e-6 and w.min() >= 0
    assert j.min() >= 0 and j.max() < len(NAMES)
    active = np.unique(j[w > 0])
    inv = np.zeros_like(REST)
    by_name = {b['m_boneName']: b['m_invBindPose'] for b in obj['m_skeleton']['m_bones']}
    inv[active, :3] = np.array([by_name[NAMES[k]] for k in active]).reshape(-1, 3, 4)
    inv[active, 3, 3] = 1
    bind_error = abs(REST[active] @ inv[active] - np.eye(4)).max()
    assert bind_error < .001
    a, b, c = p[f].transpose(1, 0, 2)
    cross = np.cross(b-a, c-a)
    area = np.linalg.norm(cross, axis=1) * .5
    degenerate = area <= 1e-10
    assert not degenerate.any()
    opposite = np.sum(cross * n[f].mean(axis=1), axis=1) < 0
    a, b, c = uv[f].transpose(1, 0, 2)
    u, v = b-a, c-a
    flat = (u[:, 0]*v[:, 1] == u[:, 1]*v[:, 0])
    stats = dict(level=level, vertices=len(p), triangles=len(f), max_index=int(f.max()),
                 zero_area_triangles=int(degenerate.sum()), uv_min=uv.min(0).tolist(),
                 uv_max=uv.max(0).tolist(), zero_uv_area_triangles=int(flat.sum()),
                 zero_uv_surface_pct=round(float(100*area[flat].sum()/area.sum()), 5),
                 opposing_mean_normal_triangles=int(opposite.sum()),
                 opposing_surface_pct=round(float(100*area[opposite].sum()/area.sum()), 5),
                 active_joints=len(active), max_influences=int((w > 0).sum(1).max()),
                 max_weight_sum_error=round(float(sum_error), 10),
                 max_unit_normal_error=round(float(unit_error), 10),
                 max_rest_times_inverse_bind_error=round(float(bind_error), 8))
    return stats, inv


def masks(mesh, inv, poses):
    """Depth coverage at fixed orthographic scale and origin across all levels."""
    p, j, w = (mesh[k] for k in ('pos', 'joints', 'weights'))
    f = np.ascontiguousarray(mesh['faces'], 'i')
    size = 512
    image = np.zeros((size, size, 3), 'u1')
    depth = np.empty((size, size), 'f')
    for pose in poses:
        mat = np.einsum('nk,nkij->nij', w, (pose @ inv)[j])
        xyz = np.einsum('nij,nj->ni', mat[:, :3, :3], p) + mat[:, :3, 3]
        for angle in (0, np.pi/4, np.pi/2, np.pi):
            c, s = np.cos(angle), np.sin(angle)
            screen = (xyz - [0, 0, 52]) @ np.array([[-s, 0, c], [c, 0, s], [0, 1, 0]])
            screen[:, :2] = screen[:, :2] * [3, -3] + size / 2
            assert screen[:, :2].min() >= 0 and screen[:, :2].max() < size
            buf = np.column_stack((screen, mesh['norm'], mesh['uv'])).astype('f')
            depth.fill(-999)
            view.dll.draw(size, size, *map(view.ptr, [image, depth, TEX, buf, f]), len(f))
            yield depth > -900


def audit(path, poses):
    rows = []
    for i in range(4):
        mesh = unpack_model(path, i)
        row, inv = inspect(path, i, mesh)
        frames = list(masks(mesh, inv, poses))
        if not i:
            reference = frames
        else:
            assert rows[-1]['triangles'] > row['triangles']
        iou = [float((a & b).sum() / (a | b).sum()) for a, b in zip(reference, frames)]
        row['min_silhouette_iou_vs_lod0'] = round(min(iou), 6)
        row['mean_silhouette_iou_vs_lod0'] = round(float(np.mean(iou)), 6)
        rows.append(row)
    return rows


def main(base):
    report = packages(base)
    poses = [REST, sample_pose('stance', 'out_of_combat_stand_idle', 0),
             sample_pose('optional', 'melee_quick_1', 4)]
    report['scope'] = ('Offline body draws only. Silhouette IoU compares each build to its own LOD0 '
                       'at 512 px, 3 pixels per unit, angles 0, 45, 90 and 180 degrees, in rest, '
                       'v04 idle frame 0 and v04 melee_quick_1 frame 4. No game graph, IK or runtime culling.')
    report['v04'] = audit(Path('mod') / MODEL, poses)
    report['v03'] = audit(base / 'mod' / MODEL, poses)
    dst = Path('kit/geometry-audit.json')
    dst.write_text(json.dumps(report, sort_keys=True, indent=2, allow_nan=False) + '\n')
    print('Verified', report['unique_paths'], 'distinct paths and 4 body LODs per build.', dst)


if __name__ == '__main__':
    if not __debug__:
        raise RuntimeError('Run without -O for validation')
    main(Path(sys.argv[1]))
