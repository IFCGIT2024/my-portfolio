function sampleBody(){
 const heights=[[449,55.554],[531,52.522],[532,56.806],[1778,55.554],[2014,74.809],[2589,66.935],[3748,57.345],[4309,85.045],[4310,6.745],[5759,57.470],[6321,9.190]];
 let raw=new U8(15192*28),d=view(raw);
 for(let i=0;i<15192;i++){
  let o=28*i;
  d.setFloat32(o,4+(i%243)/83,true);d.setFloat32(o+4,8+Math.cos(i/311),true);d.setFloat32(o+8,i>=449&&i<2195?61:78,true);w32(raw,o+16,0x80401001);
  w16(raw,o+12,asHalf(.15));w16(raw,o+14,asHalf(.17));raw[o+24]=255;
  if(i>=6321&&i<6681)w16(raw,o+12,asHalf(.9))
 }
 for(let [i,z] of heights)d.setFloat32(28*i+8,z,true);
 d.setFloat32(28*1782,5.957233,true);d.setFloat32(28*1782+4,6.329685,true);d.setFloat32(28*1782+8,56.805996,true);
 for(let i of [2199,2200])d.setFloat32(28*i+8,65,true);
 let buffers=[];
 for(let [level,n] of [15192,10839,6933,4163].entries()){
  let v=new U8(Math.ceil((n+1)/256)*256*28);v.set(raw.subarray(0,28*n));
  for(let i=n;i<v.length/28;i++)v[28*i+24]=255;
  let modes=U8.of(2,18,114,1,0,0,0),suffix=concat(new U8(64),v.slice(0,28),modes);
  let pack=writePrefix({raw:v,modes,suffix});check(eq(v,vertexPrefix(pack,n).raw),'Synthetic vertex stream failed.');
  buffers.push(['MVTX',pack],['MVTX',bytes('skip')],['MVTX',bytes('other')],['MIDX',bytes('sample index')])
 }
 return resource(buffers)
}
function resource(parts){
 let b=new U8(16+12*parts.length);w32(b,0,b.length);w16(b,4,12);w32(b,8,8);w32(b,12,parts.length);
 let s=parts.map(([tag,data],i)=>{b.set(bytes(tag),16+i*12);return {tag,h:16+i*12,data}});
 return rebuild(b,s)
}
function fxRootFixture(keys){
 let r=new U8(8+keys.length*16+keys.reduce((n,k)=>n+k.length+1,0)),o=8+keys.length*16;
 w32(r,0,8);w32(r,4,keys.length);
 keys.forEach((k,j)=>{let h=8+j*16,[lo,hi]=id64(k);w32(r,h,lo);w32(r,h+4,hi);w32(r,h+8,o-h-8);r.set(bytes(k),o);o+=k.length+1});
 let words=bytes(keys.join('\0')+'\0'),buf=new U8(Math.ceil(words.length/4)*4+4);buf.set(words);w32(buf,buf.length-4,keys.length);
 let a=encodeLZ(buf),b=encodeLZ(U8.of(13)),h=new U8(120);
 for(let [i,v] of [[0,0x4b563305],[5,1],[7,words.length],[8,1],[10,1],[13,a.length+b.length],[18,buf.length],[19,a.length],[20,1],[21,b.length]])w32(h,4*i,v);
 return resource([['RERL',r],['DATA',concat(h,a,b)]])
}
function fxFixture(){
 let files=new Map(),desc=new U8(40);w16(desc,0,1);w16(desc,20,256);w16(desc,22,64);w16(desc,24,1);desc[26]=20;desc[27]=3;
 for(let [i,key] of beams.entries()){
  let d=desc.slice();d[26]=[20,2,1,4][i];files.set(key+'_c',resource([['DATA',d]]))
 }
 files.set(fxRoots[0]+'_c',fxRootFixture([beams[0],glow]));
 files.set(fxRoots[1]+'_c',fxRootFixture([beams[2],glow]));
 files.set(glow+'_c',fxRootFixture([beams[1],beams[3]]));return files
}
function bodyFixture(){
 let fs=new Map([[modelKey,sampleBody()]]);
 for(let type of ['ao','sss_trans','color'])fs.set(bodyPrefix+'materials/drifter_lower_body_'+type+'_test.vtex_c',type==='color'?fixtureTexture():bytes('no edits'));
 return packageFiles(fs)
}
function fixtureTexture(){
 let W=2048,n=68;for(let w=W;w;w>>=1)n+=Math.ceil(w/4)**2*16;
 let out=new U8(n);w32(out,0,68);w16(out,4,12);w32(out,8,8);w32(out,12,1);out.set(bytes('DATA'),16);w32(out,20,8);w32(out,24,40);
 w16(out,28,1);w16(out,48,W);w16(out,50,W);w16(out,52,1);out[54]=20;out[55]=12;
 let im=new U8(W*W*4),colors=[[79,62,44],[49,44,36],[29,28,31],[32,36,42],[44,30,22],[56,34,19],[17,18,20],[209,190,150],[92,71,52],[82,71,62],[110,115,139],[106,106,106],[40,32,25],[70,54,38],[70,66,52],[92,71,54]];
 for(let y=0;y<W;y++)for(let x=0;x<W;x++)im.set(colors[(x>>9)+4*(y>>9)],(y*W+x)*4);
 return writeSurface(out,surface(out,true),im)
}
function shellFixture(){
 const {sin,cos,abs,max,sign,PI}=Math,out=[];
 for(const [j,[z,x,rx,ry,s]] of [[53,.3,11.2,15.6,.52],[57,.1,11.3,15.1,.46],[61,0,11,14.75,.39],[64,-.08,10.85,14.4,.405],[67,-.12,10.6,14.15,.37]].entries())
 for(let k=0;k<=82;k++){
  const a=s+k/82*(2*PI-2*s),w=.3*sin(5*a+z*.17)+.19*cos(8*a-z*.12)+.24*sin(13*a+.22*z)+.55*sin(22*a-.1*z)*max(0,(65-z)/12);
  const h=(1.28*sin(3*a)+1.4*cos(11*a)+1.25*sin(24*a)+1.05*sin(a)-2.8*max(0,cos(15*a+.35))**8)*max(0,(57-z)/4);
  const H=z+.34*sin(2*a+z*.1)+.37*cos(3*a-z*.2)+h,A=x+(rx+w)*sign(cos(a))*abs(cos(a))**.845,B=(ry+w)*sign(sin(a))*abs(sin(a))**.845;
  out.push([449+j*83+k,A,B,H]);if(!k||k===82)for(const [n,t] of [[1,.14],[2,1]])out.push([(k?1921:1777)+j*3+n,A-4.9*t,B+(k?1:-1)*2.1*t,H])
 }
 return out
}
function shellTest(){
 let worst=0,changed=0;for(const [id,x,y,z] of shellFixture()){
  const a=Math.abs(y),s=Math.sign(y),f=ease((69-z)/15),top=ease((70-z)/4),q=ease((x-3)/5)*ease((16-a)/7)*top;
  const px=x+1.8975*f*Math.tanh(.13*x)+.75*q,py=y+1.65*f*Math.tanh(.13*y)+1.2*q*s;
  const u=ease((x-1)/4)*ease((16-a)/5)*top*ease((z-50)/6);
  const input=[px,py,z].map(Math.fround),expected=[px+u*(.35+1.05*ease((9-x)/3.5)),py+.55*u*s,z].map(Math.fround);
  let [dx,dy]=offset04(...input),err=Math.hypot(expected[0]-input[0]-dx,expected[1]-input[1]-dy);
  if(dx>0)changed++;worst=Math.max(worst,err);check(err<5e-6,'Coat motion error '+id)
 }
 return {points:435,changed,worst}
}
async function testAll(){
 const shell=shellTest();
 check(crc(bytes('123456789'))===0xcbf43926,'Bad CRC32');
 check(eq(id64(beams[0]),[0x7484e122,0x46747a90]),'RERL id');
 let maps=fxFixture(),out=await fxBuild(async k=>maps.get(k)),files=readPack(out.pack);
 check(files.size===7&&beams.every(k=>!files.has(k+'_c')&&files.has(privateName(k)+'_c')),'A shared effect escaped.');
 for(let root of fxRoots)check(refs(files.get(root+'_c')).every(r=>r.name.includes('jason05')),'Missing override.');
 let damaged=out.pack.slice();damaged[damaged.length-1]^=13;let failed=false;
 try{readPack(damaged)}catch(e){failed=true}check(failed,'Bad CRC accepted.');
 let failedFX=false;
 try{await fxBuild(async k=>fxRootFixture(['materials/unrelated.vtex']))}catch(e){failedFX=true}
 check(failedFX,'Unconfirmed beam was replaced.');
 for(let n of [1,7,128,2067,12938]){
  let a=U8.from({length:n},(_,i)=>i%8?i&255:hash(i,4)*256);
  check(eq(lz4(encodeLZ(a),n),a),'LZ4 test');
 }
 let sample=bodyFixture(),result=buildBody(sample);
 check(result.pack.length>5000000&&result.fit.counts.length===4,'Body build failed.');
 let orig=readPack(sample),dst=readPack(result.pack);
 for(let [k,v] of orig)if(k!==modelKey&&!k.includes('_color_'))check(eq(dst.get(k),v),'Unexpected file change.');
 return {shell,fxEntries:files.size,atlasError:result.mae,syntheticBodyEntries:dst.size,changed:result.fit.counts}
}
function testGroups(){
 // First plane contains one 1-bit escape group, one 2-bit and one 4-bit.
 let head=new U8(7).fill(170);head[0]=168;
 let delta=concat(U8.of(161),head,U8.of(57,0,0,0),U8.of(2,0,2),U8.of(128,0,0,0),U8.of(32,0,0,0,0,0,0,0));
 // This group is 4-bit (header 57 encodes indices 1,2,3,0). The last 13 groups are zero.
 let suffix=new U8(35);suffix[24]=255;suffix[0]=253;
 let src=concat(delta,suffix);let p=vertexPrefix(src,255);
 for(let i=0;i<255;i++)check(p.raw[i*28]===(i===0?253:(253+Math.min(3,1+(i>>4)))%256),'Compressed plane mismatch.')
}
async function testContainers(){
 let raw=fxFixture(),flat=packageFiles(raw),header=28+u32(flat,8),index=flat.slice(0,header),numbered=flat.slice(header);
 // Convert the inline tree to an external segment with no embedded data.
 let i=28;function str(){let a=index.indexOf(0,i);let more=a>i;i=a+1;return more}
 while(str())while(str())while(str()){w16(index,i+6,37);i+=18}
 w32(index,12,0);
 let file=(name,b)=>({name,size:b.length,slice:(lo,hi)=>({arrayBuffer:async()=>b.slice(lo,hi).buffer})});
 let dir=file('pak01_dir.vpk',index),part=file('pak01_037.vpk',numbered);
 let a=await fetchEffects([dir,part]),b=await fetchEffects([file('drifter_dir.vpk',flat)]);
 check(eq(a.pack,b.pack),'Numbered VPK does not match inline VPK.');
 let blocked=false;
 try{await fetchEffects([dir])}catch(e){blocked=e.message.includes('pak01_037.vpk')}
 check(blocked,'Missing segment was not named.');
 let foreign=fxFixture();foreign.set(fxRoots[1]+'_c',fxRootFixture(['materials/particle/abilities/drifter/drifter_unknown.vtex']));
 let safe=false;try{await fxBuild(async path=>foreign.get(path))}catch{safe=true}check(safe,'Shared texture fallback was not blocked.');
 let def=U8.of(0x22,65,66,2,0,0x50,65,66,67,68,69);
 check(asc(lz4(def,13))==='ABABABABABCDE','Overlapping LZ4 copy failed');
 return {handSpecificRoots:2,privateTextures:4,indirectGlow:1,missingPartBlocked:blocked}
}
async function testLayouts(){
 const source=fxFixture();
 const fetch=k=>source.get(k);
 const trio=readPack((await fxBuild(fetch,false)).pack),one=readPack((await fxBuild(fetch,true)).pack);
 for(let key of beams){
   const k=privateName(key)+'_c';
   check(eq(trio.get(k),one.get(k))===key.includes('single'),'Beam layout was not applied selectively.');
 }
 const pixels=streak(512,192,false,false);
 for(let j=0;j<3;j++){
  const channel=x=>pixels[4*((j*64+32)*512+x)+3];
  check(channel(0)===0&&channel(511)===0&&channel(384)>90,'Broken trail silhouette.');
 }
 for(let fmt of [27,28]){
  let tex=source.get(beams[0]+'_c').slice();
  tex[blocks(tex).find(t=>t.tag==='DATA').o+26]=fmt;
  const out=refinishBeam(tex,beams[0]);check(surface(out).fmt===fmt,'Changed beam format.');
 }
}