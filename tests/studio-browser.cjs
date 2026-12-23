// Run with a local Chrome binary (CHROME), playwright-core and axe-core. No learner code runs here.
"use strict";
const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
const path=require("node:path"),http=require("node:http"),fs=require("node:fs");
const root=path.resolve(__dirname,"../docs/projects/fall-2026");
const server=http.createServer((req,res)=>{
  const p=path.resolve(root,"."+new URL(req.url,"http://localhost").pathname);
  if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404).end();return;}
  res.setHeader("Content-Type",({".html":"text/html",".js":"text/javascript",".css":"text/css"})[path.extname(p)]+";charset=utf-8");
  fs.createReadStream(p).pipe(res);
});
async function main(){
  await new Promise(ok=>server.listen(0,"127.0.0.1",ok));
  const base="http://127.0.0.1:"+server.address().port+"/";
  const browser=await chromium.launch({executablePath:process.env.CHROME||"/usr/bin/chromium",headless:true});
  const page=await browser.newPage({viewport:{width:1366,height:920}});
  const errors=[],violations=[];
  page.setDefaultTimeout(5000);
  page.on("pageerror",e=>{errors.push(e.message);console.error(e.stack);});
  const button=text=>page.getByRole("button",{name:text,exact:true}).first().click();
  const task=id=>page.selectOption("#activity",id);
  const go=async query=>{
    await page.goto(base+"java-studio.html?"+query);
    await page.waitForSelector("#prompt");
    assert.equal(errors.length,0);
  };
  async function audit(name){
    if(!await page.evaluate(()=>!!window.axe))await page.addScriptTag({path:require.resolve("axe-core/axe.min.js")});
    const issues=await page.evaluate(async()=> (await axe.run(document,{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]}})).violations.map(v=>[v.id,v.impact,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
    if(issues.length){console.log(name,JSON.stringify(issues));violations.push(...issues);}
    else console.log("axe checks passed",name);
  }
  async function noOverflow(label){
    const sizes=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
    assert.ok(sizes[0]<=sizes[1]+1,label+" overflow "+sizes);
  }
  const grade=async answer=>{
    await page.fill("#response",String(answer));await page.selectOption("#confidence","sure");await page.click("#check");
    assert.ok((await page.locator(".diagnostic").innerText()).includes("Correct"));
  };
  try{
    await go("");
    assert.equal(await page.innerText("#family option:checked"),"Packing boxes");
    await audit("worked example");await noOverflow("desktop");
    if(process.env.STUDIO_SCREENSHOT)console.log("PREVIEW "+(await page.screenshot({type:"jpeg",quality:65})).toString("base64"));
    await page.keyboard.press("Tab");assert.equal(await page.evaluate(()=>document.activeElement.className),"skip");
    await page.keyboard.press("Enter");assert.equal(await page.evaluate(()=>document.activeElement.id),"task");
    await page.click("#settings");await audit("settings");
    await page.keyboard.press("Escape");assert.equal(await page.evaluate(()=>document.activeElement.id),"settings");
    await page.click("#trace-step");await button("Next step");await audit("trace");
    await page.click("#fresh-predict");
    const expected=await page.evaluate(()=>Foundations.make({...Object.fromEntries(new URLSearchParams(location.search)),size:1,depth:1,bug:"clean"}).actual);
    await grade(expected);
    assert.equal(await page.evaluate(()=>Learning.summary(Learning.load(),"trace").independent),1);
    await page.click("#progress");await page.locator("details.skill").nth(1).locator("summary").click();await audit("progress");await page.keyboard.press("Escape");
    await go("task=contract&seed=902&family=string");await button("Cases");
    await grade(await page.evaluate(()=>Activities.offer("contract",Foundations.make({family:"string",seed:902,bug:"clean"}),902).answer));
    assert.equal(await page.evaluate(()=>Learning.summary(Learning.load(),"contracts").independent),0);
    await go("task=predict&family=arithmetic&seed=904");
    await task("complete");
    await grade(await page.evaluate(()=>Foundations.make({family:"arithmetic",seed:904,bug:"clean"}).completion.answer));
    assert.equal(await page.evaluate(()=>Learning.summary(Learning.load(),"build").independent),0);
    await go("task=investigate&family=dispatch&seed=131");
    await page.click("#info");assert.doesNotMatch(await page.locator("#modal").innerText(),/observed frames/i);await page.keyboard.press("Escape");
    await go("task=guard&seed=526&family=readings&support=solo");await audit("guard");
    await grade(await page.evaluate(()=>Activities.offer("guard",Projects.make({family:"readings",seed:526,bug:"clean"}),526).answer));
    await go("task=probe&seed=17&family=array");
    const suite=await page.evaluate(()=>Activities.matrix(Foundations.make({family:"array",seed:17,bug:"clean"}),Foundations,{family:"array",seed:17},Foundations.families.find(f=>f.id==="array")).rows.map(row=>row.expected));
    const picks=page.locator("#task form input");await page.selectOption("#confidence","sure");
    await picks.first().fill("9999");await page.click("#check");assert.match(await page.innerText("#task"),/Survived/);
    for(let i=0;i<suite.length;i++)await picks.nth(i).fill(suite[i]);
    await page.click("#check");assert.match(await page.innerText("#task"),/All selected outcomes/);await audit("mutation suite");
    await page.click("#next");await page.locator("#view textarea").fill("class MyTests { /* keep */ }");await task("debug");await task("repair");
    await button("MyTests.java");assert.match(await page.inputValue("#view textarea"),/keep/);
    await button("Add class");await page.fill("#modal input","AuditLog");await button("Create file");await page.fill("#view textarea","class AuditLog { int changes; }");
    await task("modify");await button("AuditLog.java");assert.match(await page.inputValue("#view textarea"),/changes/);
    await task("document");await page.click("#review");assert.match(await page.innerText("#task"),/Add a draft/);
    await go("task=complete&seed=99&family=ledger");
    assert.ok((await page.locator(".listing").first().innerText()).includes("▢"));
    await grade("this.balance = (balance);");
    await go("family=ledger&task=debug&fault=multiple&seed=3");
    await button("Wallet.java");await audit("fault");
    await page.locator("#task textarea").first().fill("Isolate the wrong initial value and a divergent object.");
    await page.selectOption("#response","multiple");await page.selectOption("#confidence","unsure");await page.click("#check");
    await page.click("#next");await button("Wallet.java");
    const edit=page.locator("#view textarea");
    await edit.fill('class Wallet { /* <img src=x onerror="alert(1)"> */ }');
    await button("Source");await button("Edit");assert.match(await edit.inputValue(),/onerror/);
    await page.reload();assert.match(await edit.inputValue(),/onerror/);
    assert.equal(await page.locator("#view img").count(),0);
    await page.locator("#task textarea").first().fill("Check the constructor first.");await page.click("#review");await audit("editor");
    await task("design");await button("Add relationship");await button("Compare with a model");await page.keyboard.press("Escape");
    await task("junit");await button("MyTests.java");await edit.fill("class Tests {}");
    const download=page.waitForEvent("download");await page.click("#archive");
    assert.match((await download).suggestedFilename(),/ledger-3\.zip$/);
    await page.click("#access");await button("Check my prediction");
    await button("Fix the sign and hide the helper");await button("Check my prediction");
    await button("Rename the private helper");await button("Check my prediction");
    await audit("access example");await page.keyboard.press("Escape");
    await task("create");assert.ok((await edit.inputValue()).includes("Implement the contract"));
    await go("task=debug&family=readings&fault=test&depth=3");await button("SensorLogTest.java");
    await task("repair");await button("SensorLogTest.java");assert.match(await edit.inputValue(),/assert/);
    await go("family=dispatch&task=integrate&depth=3&fault=overload&seed=0");
    if(process.env.STUDIO_PROJECT_PREVIEW)console.log("PREVIEW "+(await page.screenshot({type:"jpeg",quality:65})).toString("base64"));
    await page.setViewportSize({width:320,height:720});await noOverflow("project");await audit("320px project");
    if(process.env.STUDIO_MOBILE_PREVIEW)console.log("PREVIEW "+(await page.screenshot({type:"jpeg",quality:65,fullPage:true})).toString("base64"));
    await page.locator(".brief .jump").click();
    assert.equal(await page.evaluate(()=>document.activeElement.id),"task");
    await page.locator("#task .jump").click();
    assert.equal(await page.evaluate(()=>document.activeElement.id),"program");
    for(const name of ["Source","Trace","Cases","Edit","UML","API"]){await button(name);await noOverflow(name);}
    await page.click("#settings");await noOverflow("settings");await page.keyboard.press("Escape");
    await page.setViewportSize({width:1280,height:900});
    const steps=await page.evaluate(()=>Activities.steps.map(t=>t.id));
    for(const id of steps){await task(id);assert.ok(await page.locator("#prompt").innerText());}
    await page.click("#focus");await page.selectOption("#family","recursion");await task("investigate");
    await page.click("#reveal");await button("Compare source");await audit("solution");
    await page.click("#path");await page.keyboard.press("Escape");
    await page.goto(base+"java-drills.html?seed=19952&level=easy&drill=bug");
    await page.waitForSelector("#answers > *");assert.match(await page.locator("#source").innerText(),/scoreRounds/);
    await page.locator('a[href="java-studio.html"]').first().click();
    await page.waitForSelector("#prompt");
    for(const name of ["index.html","csci2134-final.html","java-drills.html"]){
      assert.ok(fs.readFileSync(path.join(root,name),"utf8").includes('href="java-studio.html"'));
    }
    assert.ok(fs.readFileSync(path.resolve(__dirname,"../index.html"),"utf8").includes('href="docs/projects/fall-2026/java-studio.html"'));
    assert.deepEqual(errors,[]);
    assert.deepEqual(violations,[]);
    console.log("Chromium journey passed",steps.length,"activities, keyboard, local drafts, layout, legacy links, accessible states.");
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
