const assert=require("node:assert/strict");
const vm=require("node:vm");
const read=file=>require("node:fs").readFileSync(file,"utf8");
const c={name:"Teste",camp:"A",attrs:[{n:"INT",f:"Intelecto",v:1}],skills:[{n:"Lógica",a:0,t:5,o:-2}]};
const S={chars:[c],log:[]};
let toastArgs,sequence;
const ctx=vm.createContext({S,window:{},isM:()=>false,uid:()=>String(S.log.length),toast:(...args)=>toastArgs=args,
  Math:Object.assign(Object.create(Math),{random:()=>{assert.ok(sequence.length,"mais dados rolados que o previsto");return sequence.shift()}})});
const actions=read("js/actions.js");
vm.runInContext(read("js/state.js").match(/function lg\([\s\S]*?(?=function snapC)/)[0]+
 read("js/ui-ficha.js").match(/const tot=.*?;/)[0]+
 actions.slice(actions.indexOf("/* Ações"),actions.indexOf('document.addEventListener("click"')),ctx);
for(const action of ["rolla","rollsk"]){
 const bonus=action==="rollsk"?3:0;
 for(const [v,random,rolls,base,tag] of [
   [1,[.11],[3],3,""],[0,[.99,.05],[20,2],2,"MENOR"],[-1,[0,.9],[1,19],1,"MENOR"],
   [3,[0,.4,.999],[1,9,20],20,"20 NATURAL"],[1,[.2],[5],5,""],["2",[.12,.37],[3,8],8,""]
 ]){
   sequence=[...random];c.attrs[0].v=v;
   vm.runInContext('ACT.'+action+'({ci:"0",i:"0"})',ctx);
   assert.equal(sequence.length,0);
   assert.deepEqual(Array.from(toastArgs[2]),rolls);
   assert.equal(toastArgs[3],bonus);
   assert.equal(toastArgs[4],base+bonus);
   assert.equal(toastArgs[5],rolls.length+"D20");
   assert.equal(toastArgs[6],tag);
   assert.equal(S.log.at(-1).vals.at(-1),base+bonus);
 }
}
const logged=JSON.stringify(S.log);
for(const invalid of [1.5,Infinity,"texto",51]){
 c.attrs[0].v=invalid;
 vm.runInContext('ACT.rolla({ci:"0",i:"0"})',ctx);
 assert.equal(toastArgs[0],"Atributo inválido");
}
c.skills[0].a=9;
vm.runInContext('ACT.rollsk({ci:"0",i:"0"})',ctx);
assert.equal(toastArgs[0],"Atributo indisponível");
assert.equal(JSON.stringify(S.log),logged);
console.log("Attribute and skill dice, modifiers and campaign log OK");
