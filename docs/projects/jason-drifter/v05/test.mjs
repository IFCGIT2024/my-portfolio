import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const read = name => readFile(new URL(name, import.meta.url), 'utf8');
const page = await read('./Jason-Drifter-v05.html');
const fixtures = await read('./fixtures.js');
const core = page.split('<script id="lake-core">')[1].split('</script>')[0];
const ui = page.split('<script>')[1].split('</script>')[0];
new Function(core + '\n' + ui);

async function smoke(page,core,ui){
  const ids=new Set([...page.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]));
  const elements=new Map();
  const make=()=>({width:128,height:48,files:[],hidden:true,hasAttribute:()=>false,removeAttribute(){},classList:{toggle(){}},getContext(){return {
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){},fillRect(){},drawImage(){}
  }}});
  const document={getElementById(id){
    if(!ids.has(id)) throw Error('Missing control '+id);
    if(!elements.has(id))elements.set(id,make());
    return elements.get(id);
  },createElement:make};
  const window={showDirectoryPicker(){}};
  new Function("document","window",core+"\n"+ui)(document,window);
  const get=document.getElementById;
  await get("bodybuild").onclick();
  await get("fxbuild").onclick();
  if(get("bodybuild").disabled || get("fxbuild").disabled || !/Choose/.test(get('bodyout').textContent) || !/Select/.test(get('fxout').textContent))throw Error('Input rejection UI failed.');
  get('layout').value="one"; get('layout').onchange();
  if(!get("fxdl").hidden || get("folder").hidden)throw Error("UI visibility failed.");
  return 'UI simulation passed';
}

console.log(await smoke(page, core, ui));
const run = new Function(core + '\n' + fixtures + '\nreturn (async()=>{testGroups(); await testLayouts(); return [await testContainers(), await testAll()]})()');
console.log('Synthetic resources', await run());

if (process.argv[2]) {
  const file = new Uint8Array(await readFile(process.argv[2]));
  const open = new Function(core + '\nreturn {zipBody,release04,buildBody,readPack,modelKey}');
  const { zipBody, release04, buildBody, readPack, modelKey } = open();
  const body = await zipBody(file);
  const sha256 = b => createHash('sha256').update(b).digest('hex');
  if (sha256(body) !== release04) throw Error('Wrong private input');
  for (const mode of ['fit', 'uv', 'paint']) {
    const {pack,mae,fit} = buildBody(body,mode);
    if (mode==='paint' && sha256(readPack(pack).get(modelKey)) !== sha256(readPack(body).get(modelKey))) throw Error('Paint changed the model');
    console.log('Private round trip', {mode,bytes:pack.length,sha256:sha256(pack),mae,fit});
  }
}
