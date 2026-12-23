"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),os=require("node:os");
const {execFileSync,spawnSync}=require("node:child_process");
const Access=require("../docs/projects/fall-2026/studio/access.js");
const Archive=require("../docs/projects/fall-2026/studio/archive.js");
const Projects=require("../docs/projects/fall-2026/studio/projects.js");

async function run(dir){
  const file=(name,src)=>fs.writeFileSync(path.join(dir,name),src);
  const jdk=["-m","jdk.compiler/com.sun.tools.javac.Main","-proc:none","-encoding","UTF-8"];
  const opt={timeout:25000,cwd:dir,encoding:"utf8"};
  for(let step=0;step<3;step++){
    file("Checkout.java",Access.source(step));
    for(const [index,call] of Access.calls.entries()){
      file("Client.java","class Client { public static void main(String[] a) { System.out.print("+call+"); } }");
      const result=spawnSync("java",[...jdk,"Checkout.java","Client.java"],opt);
      if(index===0&&step>0){
        assert.notEqual(result.status,0);
        assert.match(result.stderr,step===1?/private access/:/cannot find symbol/);
      }else{
        assert.equal(result.status,0,result.stderr);
        assert.equal(execFileSync("java",["-cp",".","Client"],opt),index===0?"10":step===0?"110":"90");
      }
    }
  }
  console.log("Access experiment passed 4 client executions and 2 expected compile failures");
  assert.throws(()=>Archive.project({"../Unexpected.java":"no"},""));
  const example=Projects.make({family:"dispatch",bug:"clean",depth:3,size:3,seed:143});
  const data=Archive.project({...example.files,"MatchTest.java":example.junit},"A → B, UTF-8");
  file("studio.zip",Buffer.from(await data.arrayBuffer()));
  execFileSync("unzip",["-t","studio.zip"],opt);
  execFileSync("unzip",["studio.zip"],opt);
  assert.equal(fs.readFileSync(path.join(dir,"README.txt"),"utf8"),"A → B, UTF-8");
  const sources=Object.keys(example.files).map(n=>"src/main/java/"+n);
  if(process.env.JUNIT_JAR)sources.push("-cp",path.resolve(process.env.JUNIT_JAR),"src/test/java/MatchTest.java");
  execFileSync("java",[...jdk,...sources],opt);
  console.log("ZIP names, CRC, Unicode and extracted trusted project compile passed");
}
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"studio-check-"));
run(dir).catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>fs.rmSync(dir,{recursive:true,force:true}));
