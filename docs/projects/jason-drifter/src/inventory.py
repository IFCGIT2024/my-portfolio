import struct,io,os,csv,zlib,collections
from pathlib import Path
import hashlib
f=open('upload/drifter_dir.vpk','rb')
if hashlib.file_digest(f,'sha256').hexdigest()!='2bb590159874bbf23f224fc418f536ab573f063f359fad07b95bc5acfe10c333':
 raise ValueError("Archive differs from this build's input. Review paths, animation tracks and model layout before porting.")
f.seek(0)
signature,v,ts,ds,*rest=struct.unpack('<7I',f.read(28))
t=io.BytesIO(f.read(ts))
def names():
 while True:
  name=bytearray()
  while (c:=t.read(1))!=b'\0':
   assert c
   name+=c
  if not name:return
  yield name.decode()
files={}
for ext in names():
 for folder in names():
  for name in names():
   crc,n,a,offset,size,end=struct.unpack('<IHHIIH',t.read(18));assert a==32767 and end==65535
   p=folder+'/'+name+'.'+ext
   pre=t.read(n);f.seek(28+ts+offset);data=pre+f.read(size)
   assert len(data)==n+size and zlib.crc32(data)==crc and p not in files and '..' not in p and not p.startswith('/')
   files[p]=[ext,len(data),f'{crc:08x}',offset]
   dest=Path('work')/p;dest.parent.mkdir(exist_ok=True,parents=True);dest.write_bytes(data)
print(len(files),t.tell(),ts,ds,os.fstat(f.fileno()).st_size)
for e,n in collections.Counter(r[0] for r in files.values()).items():print(e,n,sum(r[1] for r in files.values() if r[0]==e))
with open('kit/inventory.csv','w') as out:
 w=csv.writer(out);w.writerow(['resource','extension','bytes','verified_crc32','data_offset']);w.writerows([p,*r] for p,r in files.items())
