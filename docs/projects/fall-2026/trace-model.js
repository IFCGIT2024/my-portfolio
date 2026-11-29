const TraceModel = (function traceModel(E){
"use strict";
const copy=E.copy;
const nat=x=>typeof x==="string"&&/^\d+$/.test(x.trim())&&Number.isSafeInteger(Number(x));
class InputValidator{
 static alphabet(m){return [...new Set(m.groups.flatMap(([s,reads,t,w])=>[...reads,...(w===null?[]:[w])]))];}
 static draft(m,c){return m.type==="tm"?{write:null,move:null,state:null}:{pc:null,r:c.r.map(String),ip:String(c.ip),out:c.out.join(",")};}
 static validate(m,input,c,d){
  if(E.terminal(m,c))return {ok:false,error:"This machine has halted. Check your attempt or reset."};
  if(m.type==="tm"){
   const missing=[];if(d.write!=="keep"&&!this.alphabet(m).includes(d.write))missing.push("write symbol or Keep");if(![-1,1].includes(d.move))missing.push("head direction (L or R)");if(!m.states.includes(d.state))missing.push("next state");
   if(missing.length)return {ok:false,error:"Choose "+missing.join(" and ")+"."};
   return {ok:true,value:{write:d.write==="keep"?E.read(c):d.write,move:d.move,state:d.state}};
  }
  if(!Number.isInteger(d.pc)||d.pc< -1||d.pc>=m.program.length)return {ok:false,error:"Select the next instruction or HALTED."};
  if(!Array.isArray(d.r)||d.r.length!==m.n||!d.r.every(nat))return {ok:false,error:"Every register must contain a nonnegative whole number."};
  if(!nat(d.ip)||Number(d.ip)>input.split(",").length)return {ok:false,error:"Input position must be a whole number within the input tape."};
  const out=d.out.trim()===""?[]:d.out.split(",");if(!out.every(nat))return {ok:false,error:"Output must be comma-separated nonnegative whole numbers, or empty."};
  return {ok:true,value:{pc:d.pc,r:d.r.map(Number),ip:Number(d.ip),out:out.map(Number)}};
 }
 static config(m,input,c){
  if(!c||typeof c!=="object")return false;
  if(m.type==="tm")return m.states.includes(c.state)&&Number.isSafeInteger(c.head)&&Math.abs(c.head)<=5000&&c.tape&&typeof c.tape==="object"&&!Array.isArray(c.tape)&&Object.entries(c.tape).every(([k,v])=>/^-?\d+$/.test(k)&&Number.isSafeInteger(Number(k))&&Math.abs(Number(k))<=5000&&this.alphabet(m).includes(v));
  const n=v=>Number.isSafeInteger(v)&&v>=0;
  return Number.isInteger(c.pc)&&c.pc>=-1&&c.pc<m.program.length&&Array.isArray(c.r)&&c.r.length===m.n&&c.r.every(n)&&n(c.ip)&&c.ip<=input.split(",").length&&Array.isArray(c.out)&&c.out.every(n);
 }
}
class ConfigurationUpdater{
 static apply(m,c,v){if(m.type==="ram")return copy(v);const n=copy(c);if(v.write==="#")delete n.tape[c.head];else n.tape[c.head]=v.write;n.head+=v.move;n.state=v.state;return n;}
}
class TraceHistory{
 constructor(m,input,restored){this.m=m;this.input=input;const initial=E.init(m,input);const valid=Array.isArray(restored)&&restored.length>0&&restored.length<=5001&&restored.every(c=>InputValidator.config(m,input,c))&&E.same(m,restored[0],initial);this.frames=valid?copy(restored):[initial];this.index=this.frames.length-1;}
 get current(){return copy(this.frames[this.index]);}
 get latest(){return this.index===this.frames.length-1;}
 go(i){this.index=Math.max(0,Math.min(this.frames.length-1,i));}
 append(c){if(!this.latest||this.frames.length>=5001)throw Error("Cannot append to history");this.frames.push(copy(c));this.index++;}
 truncate(i){this.frames=this.frames.slice(0,Math.max(1,i+1));this.index=this.frames.length-1;}
}
class TraceSession{
 constructor(id,input,restored){if(!E.machines[id]||!E.machines[id].inputs.includes(input))throw Error("Invalid exercise");this.id=id;this.input=input;this.m=E.machines[id];this.history=new TraceHistory(this.m,input,restored);this.reference=E.trace(this.m,input);this.draft=InputValidator.draft(this.m,this.history.current);this.revealed=false;}
 get editable(){return !this.revealed&&this.history.latest&&!E.terminal(this.m,this.history.current);}
 get visibleDraft(){return this.history.latest?copy(this.draft):InputValidator.draft(this.m,this.history.current);}
 edit(k,v){if(!this.editable)return false;if(k==="reg"){const [i,value]=v;if(!Number.isInteger(i)||i<0||i>=this.m.n)return false;this.draft.r[i]=value;}else if(Object.prototype.hasOwnProperty.call(this.draft,k)){this.draft[k]=v;}else return false;return true;}
 validation(){return InputValidator.validate(this.m,this.input,this.history.current,this.draft);}
 back(){if(!this.revealed)this.history.go(this.history.index-1);}
 latest(){if(!this.revealed)this.history.go(this.history.frames.length-1);}
 advance(){
  if(this.revealed)return {ok:false,error:"Close the review before editing."};
  if(!this.history.latest){this.history.go(this.history.index+1);return {ok:true,kind:"browse"};}
  if(this.history.frames.length>=5001)return {ok:false,error:"Step limit reached. Check your attempt."};
  const v=this.validation();if(!v.ok)return v;
  const next=ConfigurationUpdater.apply(this.m,this.history.current,v.value);
  this.history.append(next);this.draft=InputValidator.draft(this.m,next);return {ok:true,kind:"save"};
 }
 undo(){if(this.revealed||this.history.frames.length<=1)return false;this.history.truncate(this.history.frames.length-2);this.draft=InputValidator.draft(this.m,this.history.current);return true;}
 reset(){this.history=new TraceHistory(this.m,this.input);this.draft=InputValidator.draft(this.m,this.history.current);this.revealed=false;}
 check(){this.revealed=true;let first=-1;for(let i=0;i<Math.max(this.history.frames.length,this.reference.length);i++){if(!E.same(this.m,this.history.frames[i],this.reference[i])){first=i;break;}}return {first,perfect:first<0,incomplete:first===this.history.frames.length&&this.history.frames.length<this.reference.length};}
 resume(first){if(first>=0&&first<this.history.frames.length)this.history.truncate(first-1);else this.history.go(this.history.frames.length-1);this.draft=InputValidator.draft(this.m,this.history.current);this.revealed=false;}
 snapshot(){return {id:this.id,input:this.input,attempt:copy(this.history.frames)};}
}
class TraceStorage{
 constructor(store,key){this.store=store;this.key=key;}
 load(){try{return JSON.parse(this.store.getItem(this.key));}catch{return null;}}
 save(session){try{this.store.setItem(this.key,JSON.stringify(session.snapshot()));return true;}catch{return false;}}
}
return {InputValidator,ConfigurationUpdater,TraceHistory,TraceSession,TraceStorage};
})(LabEngine);
if(typeof module!=="undefined")module.exports=TraceModel;
