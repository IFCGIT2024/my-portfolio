from make import *
import csv
def read(path):
 blob=Path(path).read_bytes()
 sig,ver,t,d,ad,cs,ss=struct.unpack_from('<7I',blob)
 assert (sig,ver)==(0x55aa1234,2) and len(blob)==28+t+d+ad+cs+ss
 tree=io.BytesIO(blob[28:28+t])
 def take():
  x=bytearray()
  while (b:=tree.read(1))!=b'\0':
   assert b;x.extend(b)
  return x.decode()
 files={}
 while (e:=take()):
  while (dr:=take()):
   while (n:=take()):
    crc,pre,a,offset,size,end=struct.unpack('<IHHIIH',tree.read(18))
    assert not pre and a==32767 and offset+size<=d and end==65535
    key=dr+'/'+n+'.'+e;z=blob[28+t+offset:28+t+offset+size]
    assert zlib.crc32(z)==crc and key not in files
    files[key]=z
 assert tree.tell()==t
 return files
def test():
 manifest=open('kit/overrides.csv','w');w=csv.writer(manifest);w.writerow(['mod','path','bytes','verified_crc32'])
 for src,mod in [('mod','Jason-Drifter-v04.vpk'),('stance','Jason-Movement-v04.vpk'),('optional','Jason-Quick-Swing-v04.vpk'),('portrait','Jason-Portraits-v04.vpk')]:
  files=read(mod);assert len(files)==dict(mod=4,stance=11,optional=6,portrait=7)[src]
  for key,z in files.items():
   q=Path(src)/key;base=Path('work')/key
   assert base.exists() and q.read_bytes()==z
   w.writerow([mod,key,len(z),'%08x'%zlib.crc32(z)])
   if key.endswith('vmdl_c'):
    b=list(blocks(q));old=list(blocks(base));assert load(q)==load(base)
    assert len(b)==len(old)
    for (k,x),(h,y) in zip(b,old):
     assert k==h
     if k not in ['MVTX','MDAT','MIDX']:assert x==y
    from readback import unpack_model
    for i,g in enumerate(load(q,'CTRL')['embedded_meshes']):
     a=g['m_vertexBuffers'][0];c=g['m_indexBuffers'][0]
     data=np.frombuffer(decode(b[a['m_nBlockIndex']][1],a['m_nElementCount'],28),dt)
     tri=np.frombuffer(decode(b[c['m_nBlockIndex']][1],c['m_nElementCount'],2),'<u2')
     obj=unpack(b[g['m_nDataBlock']][1])[0];ref=md[i]
     for k in ('m_attachments','m_hitboxsets','m_skeleton'):assert obj[k]==ref[k]
     for j,r in enumerate(obj['m_sceneObjects'][0]['m_drawCalls']):
      start=r['m_nStartIndex'];count=r['m_nIndexCount'];ix=tri[start:start+count]
      assert len(ix)==count and ix.max()<r['m_nVertexCount']<=len(data)
      if i%3==0 and j==0:
       v,f=buffer(i//3)
       render=unpack_model(q,i//3)
       original=lod(np.load("model.npz"),i//3)
       for key,eps in zip(["pos","norm","uv","weights","joints"],[.0001,.005,.00032,.0041,0]):
        assert np.allclose(render[key],original[key],atol=eps),key
       assert np.array_equal(data[:len(v)],v) and count==len(f)
       assert r['m_material'].endswith('drifter_lower_body.vmat')
       assert (data['w'].sum(1)==255).all()
       assert np.all(np.logical_or.reduce([(ix.reshape(-1,3)==np.roll(f.reshape(-1,3),k,axis=1)).all(1) for k in range(3)]))
      else:assert not ix.any()
   elif src=='stance':
    from posture import verify_stance,FILES
    assert q.stem in FILES
    verify_stance(base,q)
   elif key.endswith('vnmclip_c'):
    x=load(q);y=load(base)
    for k in ('m_nNumFrames','m_flDuration','m_events','m_rootMotion','m_syncTrack','m_skeleton'):assert x[k]==y[k]
    for i,tr in enumerate(x['m_trackCompressionSettings']):
     assert tr['m_nTrackReadOffset']==sum(3*(not s['m_bIsRotationStatic'])+3*(not s['m_bIsTranslationStatic']) for s in x['m_trackCompressionSettings'][:i])
    names,par,_=clips.skeleton()
    new=clips.model_space(clips.local_frames(x),par);prior=clips.model_space(clips.local_frames(y),par)
    assert np.isfinite(new).all()
    assert new[4,17,0,3]>new[4,13,0,3] and prior[4,17,0,3]<prior[4,13,0,3]
    assert np.allclose(new[:,20:26],prior[:,20:26])
    assert np.allclose(new[[0,-1]],prior[[0,-1]],atol=.04)
   elif src=='portrait' and 'sm_psd_' not in key:
    from portraits import layout
    assert layout(z)==layout(base.read_bytes()) and len(z)==base.stat().st_size
   else:
    assert tex._layout(z)==tex._layout(base.read_bytes())
    tex.decode(q).load()
  print('Read-back verified',mod,len(files))
 manifest.close()
if __name__=='__main__':test()
