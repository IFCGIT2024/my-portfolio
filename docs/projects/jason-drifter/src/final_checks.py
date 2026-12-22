"""Review the final decoded VPKs against v0.3 and an independent second v0.4 build."""
from matched import *
from art_study import lightness,coverage,source,tex
import csv,sys,hashlib,itertools,json,struct
from verify import read

def light(folder):
    m=mesh(folder);pose=motion(folder,IDLE)[0]
    def rendered():return coverage(m.render(pose,np.pi,.05,100,136,(0,0,51),109,4,True))
    prior=m.tex
    uv=m.uv.copy()
    if len(uv)==13604:m.uv[2895:3117]+=[.75,.25]
    m.tex=np.zeros((2048,2048,3),np.uint8)
    black=rendered()
    for channel,tile in enumerate([0,8,15]):
        u,v=tile%4*512,tile//4*512
        m.tex[v:v+512,u:u+512,channel]=205
    dyes=rendered()-black
    labels=np.where(dyes.max(2)>52,dyes.argmax(2)+1,0)
    m.uv=uv
    color=next((folder/'mod'/source/'materials').glob('*lower_body_color*'))
    for mip in (0,3):
        im=tex.decode(color,mip).convert('RGB')
        m.tex=np.array(im.resize((2048,2048),Image.Resampling.NEAREST))
        rgb=rendered()
        for gain in (1,.62):
            value=lightness(black+(rgb-black)*gain)
            b,s,y=[value[labels==k].mean() for k in (1,2,3)]
            yield [mip,gain,*np.round([b,s,y,s-b,y-b],3)]
    m.tex=prior

def verify(old,twin):
    packages=sorted(Path('.').glob('Jason-*.vpk'))
    assert len(packages)==4
    payloads={};hashes={}
    for path in packages:
        data=path.read_bytes()
        assert (twin/path).read_bytes()==data
        hashes[path.name]=hashlib.sha256(data).hexdigest()
        payloads[path.name]=read(path)
    with open('kit/VPK-SHA256.txt','w') as out:
        for name,value in hashes.items():out.write(f'{value}  {name}\n')
    with open('kit/overlay-checks.csv','w') as out:
        w=csv.writer(out)
        w.writerow([*payloads,'paths','unique','same paths as 0.3','changed payloads'])
        for flags in itertools.product([0,1],repeat=4):
            active=[name for name,f in zip(payloads,flags) if f]
            files={key:val for name in active for key,val in payloads[name].items()}
            count=sum(len(payloads[name]) for name in active)
            previous={k:v for name in active for k,v in read(old/name.replace('v04','v03')).items()}
            assert count==len(set(k.lower() for k in files)) and files.keys()==previous.keys()
            w.writerow([*flags,count,len(files),'yes',sum(v!=previous[k] for k,v in files.items())])
    glb=Path('kit/Jason-Drifter.glb').read_bytes()
    assert (twin/'kit/Jason-Drifter.glb').read_bytes()==glb
    hdr=struct.unpack_from('<4sIII4s',glb);assert hdr[:3]==(b'glTF',2,len(glb))
    doc=json.loads(glb[20:20+hdr[3]])
    actions=[a['name'] for a in doc['animations']]
    assert len(set(actions))==len(actions)==22 and len(doc['skins'][0]['joints'])==79
    print(actions,hashes)
    with open('kit/combined-light.csv','w') as out:
        w=csv.writer(out);w.writerow(['version','mip','gain','body','sleeve','yoke','sleeve_delta','yoke_delta'])
        for tag,folder in [('0.3',old),('0.4',Path('.'))]:
            for row in light(folder):w.writerow([tag,*row])
if __name__=='__main__': verify(*map(Path,sys.argv[1:]))
