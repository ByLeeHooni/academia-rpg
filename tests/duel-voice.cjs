const fs=require('fs'),assert=require('node:assert/strict');
const api=fs.readFileSync('edge/api.js','utf8');
const Room=Function('return class {'+api.slice(api.indexOf('  voiceAccess('),api.indexOf('  async webSocketMessage('))+'}')();
const room='campaigns/c/tribunals/r',r=new Room(),docs={
 'campaigns/c':{ownerUid:'gm',tribunalEnabled:true,members:['a','b','c']},'gms/gm':{},
 [room]:{phase:'debate',currentSpeakerId:'c'},
 [room+'/live/state']:{kind:'duel',actor:'a',target:'b',at:{$ms:100}},
};
for(const id of ['a','b','c'])docs['cards/'+id]={ownerUid:id,character:{camp:'c'},extra:{}};
r.sql={exec:(q,k)=>q.includes("parent='pub'")?['a','b','c'].map(id=>({path:'pub/'+id,data:JSON.stringify({ownerUid:id})})):q.includes("WHERE parent=?")?[]:[{data:JSON.stringify(docs[k])}]};
const received=[];
const sockets=['a','b','c','gm'].map(uid=>({deserializeAttachment:()=>({uid,room,floor:true,peer:uid,expires:Date.now()+5000}),serializeAttachment(){},send:text=>received.push([uid,JSON.parse(text).from])}));
r.ctx={getWebSockets:()=>sockets};
function transmit(duel){
 received.length=0;
 for(const ws of sockets)r.signal(ws,ws.deserializeAttachment(),JSON.stringify({duel,voice:'a'.repeat(3414)+'=='}));
 return received.map(x=>x[1]).join('');
}
assert.equal(transmit(100),'aaabbb');
assert.equal(transmit(101),'');
assert.equal(transmit(),'');
docs['cards/b'].extra.st='Morto';r.floor=null;assert.equal(transmit(100),'');
docs[room+'/live/state'].kind='resume';r.floor=null;assert.equal(transmit(100),'');
assert.equal(transmit(),'ccc');
console.log("Duelists, audience, master, stale packets, death and normal floor OK");
