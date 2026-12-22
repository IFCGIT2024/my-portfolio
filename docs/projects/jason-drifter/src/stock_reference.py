"""Read-only material/value analysis in the source bind pose. No stock asset export."""
from codec import *
from view import Mesh, rest, Image
import tex
def source():
 ctrl=load(p,'CTRL')['embedded_meshes'];d=list(blocks(p))
 pts=[];norm=[];uv=[];faces=[]
 # One private texture sheet in memory for matched lighting analysis.
 sheet=Image.new('RGB',(2048,2048));slots={}
 for i in [0,1]:
  vb=ctrl[i]['m_vertexBuffers'][0];ib=ctrl[i]['m_indexBuffers'][0]
  v=np.frombuffer(decode(d[vb['m_nBlockIndex']][1],vb['m_nElementCount'],28),dt)
  f=np.frombuffer(decode(d[ib['m_nBlockIndex']][1],ib['m_nElementCount'],2),'<u2')
  packed=v['n'];xy=np.column_stack((((packed>>12)&1023),(packed>>22)))/511.5-1
  z=1-abs(xy).sum(1);xy+=np.where(xy<0,-1,1)*np.minimum(0,z[:,None])
  no=np.column_stack([xy,z]);no/=np.linalg.norm(no,axis=1,keepdims=True)
  for draw in md[i]['m_sceneObjects'][0]['m_drawCalls']:
   mat=Path(draw['m_material']).stem
   if mat not in slots:
    idx=len(slots);slots[mat]=np.array([idx%3,idx//3])
    col=next((root/'materials').glob(mat+'_color_*vtex_c'))
    thumb=tex.decode(col,2 if tex._layout(col.read_bytes())[-1][0][0]>2048 else 1)
    sheet.paste(thumb.convert('RGB').resize((682,682)),tuple(slots[mat]*682))
   first=draw['m_nStartIndex'];n=draw['m_nIndexCount'];ids,tri=np.unique(f[first:first+n],return_inverse=True)
   faces.append(tri.reshape(-1,3)+sum(map(len,pts)));pts.append(v['p'][ids]);norm.append(no[ids]);uv.append((np.mod(v['uv'][ids].astype(float),1)+slots[mat])*682/2048)
 m=Mesh.__new__(Mesh)
 m.pts=lambda pose:(np.vstack(pts),np.vstack(norm));m.uv=np.vstack(uv);m.f=np.ascontiguousarray(np.vstack(faces),'i');m.tex=np.ascontiguousarray(sheet,dtype='uint8')
 return m
