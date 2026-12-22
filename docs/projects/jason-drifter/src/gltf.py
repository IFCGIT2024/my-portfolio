"""Build a portable GLB from model.npz, atlas.png and the extracted Drifter resources.

Run in the project root with Python, NumPy and SciPy. The GLB contains skinned
geometry and unblended animation previews. It does not replace the Source 2 graph.
"""
import argparse
import json
import struct
from pathlib import Path

import numpy as np
from scipy.spatial.transform import Rotation
import clips

ACTIONS = ('out_of_combat_stand_idle', 'melee_hit', 'melee_quick_1', 'melee_quick_2')
# Source (+X forward, +Y left, +Z up) to Blender via glTF (+Y up).
C = np.array([[1., 0., 0.], [0., 0., 1.], [0., -1., 0.]])
INCH = 0.0254


def global_gltf(matrix):
    out = matrix.copy()
    out[..., :3, :3] = C @ matrix[..., :3, :3] @ C.T
    out[..., :3, 3] = (matrix[..., :3, 3] @ C.T) * INCH
    return out


def local_trs(matrix, parents):
    child = parents >= 0
    local = matrix.copy()
    local[..., child, :, :] = np.linalg.inv(matrix[..., parents[child], :, :]) @ matrix[..., child, :, :]
    # The clip format has uniform scale per joint.
    basis = local[..., :3, :3]
    scale = np.cbrt(np.linalg.det(basis))
    if np.any(np.abs(scale) < 1e-10):
        raise ValueError('bone with zero scale')
    rotations = Rotation.from_matrix((basis/scale[..., None, None]).reshape(-1, 3, 3))
    q = rotations.as_quat().reshape(*scale.shape, 4)
    if q.ndim == 3:
        # Keep signs coherent over time for interpolation in all GLB viewers.
        flip = np.sum(q[1:] * q[:-1], axis=-1) < 0
        q[1:] *= np.cumprod(np.where(flip, -1, 1), axis=0)[..., None]
    return {'translation': local[..., :3, 3], 'rotation': q,
            'scale': np.repeat(scale[..., None], 3, axis=-1)}


class GLB:
    def __init__(self):
        self.buf = bytearray()
        self.json = {'asset': {'version': '2.0', 'generator': 'Drifter preview exporter'},
                     'bufferViews': [], 'accessors': [], 'nodes': [], 'animations': []}

    def view(self, data, target=None):
        self.buf.extend(bytes(-len(self.buf) % 4))
        entry = {'buffer': 0, 'byteOffset': len(self.buf), 'byteLength': len(data)}
        if target is not None:
            entry['target'] = target
        self.buf.extend(data)
        self.json['bufferViews'].append(entry)
        return len(self.json['bufferViews']) - 1

    def accessor(self, x, dtype='<f4', target=None, bounds=False):
        x = np.ascontiguousarray(x, dtype=dtype)
        assert x.ndim in (1, 2) and np.isfinite(x).all() and x.size
        kind = {1:'SCALAR', 2:'VEC2', 3:'VEC3', 4:'VEC4', 16:'MAT4'}[1 if x.ndim==1 else x.shape[1]]
        entry = dict(bufferView=self.view(x.tobytes(), target),
                     componentType={'<f4':5126, '<u2':5123, '<u4':5125}[dtype],
                     count=len(x), type=kind)
        if bounds:
            entry.update(min=np.atleast_1d(x.min(axis=0)).tolist(), max=np.atleast_1d(x.max(axis=0)).tolist())
        self.json['accessors'].append(entry)
        return len(self.json['accessors']) - 1

    def save(self, path):
        self.json['buffers'] = [{'byteLength': len(self.buf)}]
        text = json.dumps(self.json, separators=(',', ':'), allow_nan=False).encode()
        text += b' ' * (-len(text) % 4)
        self.buf.extend(bytes(-len(self.buf) % 4))
        path.parent.mkdir(exist_ok=True, parents=True)
        with path.open('wb') as handle:
            handle.write(struct.pack('<4sIII4s', b'glTF', 2, 28+len(text)+len(self.buf), len(text), b'JSON'))
            handle.write(text)
            handle.write(struct.pack('<I4s', len(self.buf), b'BIN\x00'))
            handle.write(self.buf)


def build(model, atlas, output, compare=False):
    doc = GLB()
    j = doc.json
    names, parents, rest = clips.skeleton()
    assert list(np.flatnonzero(parents < 0)) == [0]
    world = global_gltf(rest)
    bind = local_trs(world, parents)
    for i, name in enumerate(names):
        node = {'name': name, **{prop: arr[i].tolist() for prop, arr in bind.items()}}
        children = np.flatnonzero(parents == i)
        if children.size:
            node['children'] = children.tolist()
        j['nodes'].append(node)
    # Matrix values in a GLB are column-major.
    ibm = np.linalg.inv(world).transpose(0,2,1).reshape(-1,16)
    j['skins'] = [{'name': 'Drifter', 'inverseBindMatrices': doc.accessor(ibm),
                   'joints': list(range(len(names))), 'skeleton': 0}]
    j['nodes'].append({'name': 'Jason', 'skin': 0, 'mesh': 0})
    j['scenes'] = [{'name': 'Jason | Drifter', 'nodes': [0, len(names)]}]
    j['scene'] = 0
    with np.load(model, allow_pickle=False) as m:
        pos = m['pos'].astype(float) @ C.T * INCH
        norm = m['norm'].astype(float) @ C.T
        uv = m['uv']
        joints = m['joints'].astype(int)
        weights = m['weights'].astype(float)
        faces = m['faces'].astype(int)
    n = len(pos)
    assert norm.shape == pos.shape == (n,3) and uv.shape == (n,2)
    assert joints.shape == weights.shape == (n,4)
    assert faces.shape[1] == 3 and 0 <= faces.min() and faces.max() < n
    assert weights.min() >= 0 and weights.sum(axis=1).min() > 0
    weights /= weights.sum(axis=1, keepdims=True)
    joints[weights == 0] = 0
    assert 0 <= joints.min() and joints.max() < len(names)
    lengths = np.linalg.norm(norm, axis=1)
    norm[lengths < 1e-8] = (0,1,0)
    norm /= np.linalg.norm(norm, axis=1, keepdims=True)
    attrs = {'POSITION': doc.accessor(pos, target=34962, bounds=True),
             'NORMAL': doc.accessor(norm, target=34962),
             'TEXCOORD_0': doc.accessor(uv, target=34962),
             'JOINTS_0': doc.accessor(joints, '<u2', target=34962),
             'WEIGHTS_0': doc.accessor(weights, target=34962)}
    idx = doc.accessor(faces.ravel(), '<u4', target=34963)
    j['meshes'] = [{'name':'Jason', 'primitives':[{'attributes':attrs,'indices':idx,'material':0}]}]
    texture = atlas.read_bytes()
    assert texture.startswith(b'\x89PNG\r\n\x1a\n')
    j['images'] = [{'name':'Jason atlas', 'bufferView':doc.view(texture), 'mimeType':'image/png'}]
    j['textures'] = [{'source':0}]
    j['materials'] = [{'name':'Jason', 'alphaMode':'OPAQUE', 'doubleSided':True,
                       'pbrMetallicRoughness': {'baseColorTexture':{'index':0},
                                                'metallicFactor':0.,'roughnessFactor':0.78}}]
    actions = [(key, clips.base) for key in ACTIONS]
    if compare:
        actions += [(key, Path('optional/models/heroes_wip/drifter')) for key in ACTIONS[-2:]]
        actions += [('out_of_combat_run_n',clips.base)]
        actions += [(key, Path('stance/models/heroes_wip/drifter')) for key in ['out_of_combat_stand_idle','out_of_combat_run_n']]
        # Include every independently switchable clip for review in Blender.
        for layer in ('optional','stance'):
            folder=Path(layer)/'models/heroes_wip/drifter'
            for clip in sorted((folder/'clips').glob('*.vnmclip_c')):
                if (clip.stem,folder) not in actions:
                    actions.append((clip.stem,folder))
        assert len(actions)==22 and len(set(actions))==len(actions)
    for action, base in actions:
        stock = clips.base
        try:
            clips.base = base
            bones, samples, times, _ = clips.sample(action)
        finally:
            clips.base = stock
        if base != stock:
            action = 'test_' + action
        assert names == bones and np.all(np.diff(times) > 0)
        motion = local_trs(global_gltf(samples), parents)
        time_id = doc.accessor(times, bounds=True)
        anim = {'name': action, 'channels': [], 'samplers': []}
        for i, bone_name in enumerate(names):
            for prop, tracks in motion.items():
                vals = tracks[:, i]
                # Always set local positions and rotations when switching clips.
                if prop == 'scale' and np.allclose(vals, bind[prop][i], atol=1e-7, rtol=0):
                    continue
                anim['channels'].append({'sampler':len(anim['samplers']),
                                         'target':{'node':i, 'path':prop}})
                anim['samplers'].append({'input':time_id, 'output':doc.accessor(vals),
                                         'interpolation':'LINEAR'})
        j['animations'].append(anim)
    doc.save(output)
    print(f'Wrote {output}: {n} vertices, {len(faces)} triangles, {len(names)} joints, {len(actions)} animations')


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--model', type=Path, default=Path('model.npz'))
    p.add_argument('--atlas', type=Path, default=Path('atlas.png'))
    p.add_argument('--output', type=Path, default=Path('kit/Jason-Drifter.glb'))
    p.add_argument('--compare', action='store_true', help='Append the optional edited quick clips')
    build(**vars(p.parse_args()))
