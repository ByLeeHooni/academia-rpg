// Run against the local Firestore emulator only, using project demo-shattered.
import assert from "node:assert/strict";
const base="http://127.0.0.1:"+(Number(process.env.FIRESTORE_TEST_PORT)||18841)+"/v1/projects/demo-shattered/databases/(default)/documents/";
const encode=x=>Buffer.from(JSON.stringify(x)).toString("base64url");
const value=x=>Array.isArray(x)?{arrayValue:{values:x.map(value)}}:typeof x==="object"?{mapValue:{fields:fields(x)}}:
  typeof x==="number"?{integerValue:String(x)}:typeof x==="boolean"?{booleanValue:x}:{stringValue:x};
const fields=x=>Object.fromEntries(Object.entries(x).map(([k,v])=>[k,value(v)]));
async function check(uid,path,data,expected=200){
  const jwt=encode({alg:"none"})+"."+encode({sub:uid,user_id:uid,iat:Math.floor(Date.now()/1000),aud:"demo-shattered",firebase:{sign_in_provider:"custom"}})+".";
  const res=await fetch(base+path,{method:data==="DELETE"?"DELETE":data?"PATCH":"GET",headers:{authorization:"Bearer "+(uid==="admin"?"owner":jwt),"content-type":"application/json"},body:data&&data!=="DELETE"?JSON.stringify({fields:fields(data)}):undefined});
  assert.equal(res.status,expected,uid+" "+path+" "+await res.text());
}
const card={ownerUid:"player",ownerName:"Alice",sharedWith:["viewer"],character:{name:"Alice",ultimate:{name:"Arte"},camp:"school",avatar:""},skills:[],inventory:[],extra:{rit:[],powers:[],bonds:[],rewards:[]}};
const pack={name:"Teste",slots:["idle"],thumbnail:"",version:1};
for(const [path,data] of Object.entries({
  "gms/master":{},"gms/other":{},"profiles/master":{name:"Mestre",handle:"mestre"},"profiles/player":{name:"Alice",handle:"alice"},
  "campaigns/school":{id:"school",name:"Escola",ownerUid:"master",members:["player"],tribunalEnabled:true},
  "campaigns/school/tribunals/room":{campaignId:"school",ownerUid:"master",phase:"preparacao",title:"Sala",messages:[],createdAt:1,updatedAt:1},
  "cards/hero":card,"pub/hero":{ownerUid:"player",player:"Alice",name:"Alice",camp:"school",avatar:""}
}))await check("admin",path,data);
const edited={...card,character:{...card.character,name:"Bia"}};
await check("master","cards/hero",edited);
await check("master","pub/hero",{ownerUid:"player",player:"Alice",name:"Bia",camp:"school",avatar:""});
for(const uid of ["viewer","other"])await check(uid,"cards/hero",card,403);
for(const patch of [{ownerUid:"master"},{sharedWith:[]},{character:{...card.character,camp:""}}])await check("master","cards/hero",{...card,...patch},403);
await check("master","cards/hero/private/secrets",{sec:{fear:"Teste"}});
await check("viewer","cards/hero/private/secrets",null,403);
await check("master","spritePacks/test",pack);
await check("player","spritePacks/test",pack,403);
await check("master","spritePacks/test/frames/confused",{dataUrl:"data:image/webp;base64,YWJj"});
await check("player","spritePacks/test/frames/confused");
const cast="campaigns/school/cast/hero";
await check("master",cast,{pack:"test"});
await check("player",cast);
await check("viewer",cast,null,403);
await check("player",cast,{pack:"test"},403);
await check("other",cast,{pack:"test"},403);
await check("master",cast,{pack:"missing"},403);
await check("player","campaigns/school/tribunals/room/presence/hero",{uid:"player",characterId:"hero",name:"Bia",ultimate:"Arte",expression:"confused",speaking:false,updatedAt:1,color:"#aaaaaa"});
await check("player","spritePacks/test","DELETE",403);
await check("master","spritePacks/test",{...pack,name:"Novo nome",version:2});
await check("player","spritePacks/test/frames/confused");
await check("master","spritePacks/test/frames/confused","DELETE");
await check("master","spritePacks/test","DELETE");
await check("master","spritePacks/test/frames/idle",{dataUrl:"data:image/webp;base64,YWJj"},403);
console.log("Campaign permissions, sprite packs and presence OK");
