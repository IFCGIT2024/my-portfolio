"""Decode the compiled body render streams for viewing. The game applies additional logic."""
from codec import *
from clips import skeleton
def unpack_model(q,level=0):
 names=skeleton()[0];i=level*3
 meshes=load(q,'CTRL')['embedded_meshes']; g=meshes[i]
 vs=g['m_vertexBuffers'][0];fs=g['m_indexBuffers'][0]
 d=list(blocks(q))
 vertex=np.frombuffer(decode(d[vs['m_nBlockIndex']][1],vs['m_nElementCount'],28),dt)
 indices=np.frombuffer(decode(d[fs['m_nBlockIndex']][1],fs['m_nElementCount'],2),'<u2')
 obj=unpack(d[g['m_nDataBlock']][1])[0]
 draw=obj['m_sceneObjects'][0]['m_drawCalls'][0]
 vertex=vertex[:draw['m_nVertexCount']]
 f=indices[:draw['m_nIndexCount']].reshape(-1,3).astype(int)
 s=load(q);table=s['m_remappingTable'][s['m_remappingTableStarts'][i]:]
 joint_names=s['m_modelSkeleton']['m_boneName']
 for a in np.unique(vertex['j']):
  assert obj['m_skeleton']['m_bones'][a]['m_boneName']==joint_names[table[a]]
 joints=np.array([names.index(joint_names[b]) if joint_names[b] in names else -1 for b in table])[vertex['j']]
 assert joints.min()>=0
 packed=vertex['n']
 xy=np.column_stack((((packed>>12)&1023),(packed>>22)))/511.5-1
 z=1-abs(xy).sum(1)
 xy+=np.where(xy<0,-1,1)*np.minimum(0,z[:,None])
 normal=np.column_stack([xy,z]);normal/=np.linalg.norm(normal,axis=1,keepdims=True)
 return dict(pos=vertex['p'].astype(float),norm=normal,uv=vertex['uv'].astype(float),joints=joints,weights=vertex['w']/255.,faces=f)
if __name__=='__main__':
 for i in range(4):
  data=unpack_model(Path('mod')/p.relative_to('work'),i)
  np.savez('lod%d.npz'%i,**data)
  print('LOD',i,len(data['pos']),len(data['faces']))
