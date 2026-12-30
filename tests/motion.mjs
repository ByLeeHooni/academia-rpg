import assert from "node:assert/strict";
import {reaction,sampleMotion} from "../js/trial-motion.js";

const poses=["idle","talking","thinking","point","happy","angry","confused","sad","shock","despair","hurt"];
for(const pose of poses){
  const paths=new Set();
  for(let seat=0;seat<16;seat++){
    const samples=[];
    for(let frame=0;frame<=240;frame++){
      const value=sampleMotion(pose,seat,frame/60);
      if(!value)continue;
      assert(Object.values(value).every(Number.isFinite));
      assert(Math.abs(value.roll)<.23 && Math.abs(value.push)<=.4);
      samples.push(value);
    }
    paths.add(JSON.stringify(samples));
    assert.equal(sampleMotion(pose,seat,4),null);
  }
  assert.equal(paths.size,16);
}
const track={};
assert.equal(reaction(track,"A","idle",0,0,true),null);
reaction(track,"A","despair",0,1,true);
const previous=reaction(track,"A","despair",0,1.22,true);
assert(Math.abs(previous.pan)>0);
const shock=reaction(track,"A","shock",0,1.22,true);
assert.deepEqual(shock,sampleMotion("shock",0,0));
assert(shock.push<-.3 && previous.push>0);
for(const pose of ["idle","talking","happy","thinking","sad","hurt","point","confused"]){
  for(let i=0;i<150;i++)assert.equal(sampleMotion(pose,3,i/60)?.push??0,0);
}
for(const time of [4,5,6.4,9,15,38,120])assert.equal(reaction(track,"A","shock",0,time,true),null);
assert.equal(reaction(track,"B","angry",9,121,true),null);
assert.equal(reaction(track,"A","shock",0,122,true),null);
assert.equal(reaction(track,"A","talking",0,123,false),null);
assert.equal(reaction(track,"A","talking",0,124,true),null);
// A shared cut may change the seat and the expression on the same frame.
const remote={};
reaction(remote,"A","idle",0,0,true);
assert.deepEqual(reaction(remote,"B","happy",1,1,true,100),sampleMotion("happy",1,0));
assert.equal(reaction(remote,"B","happy",1,5,true,100),null);
assert.equal(reaction(remote,"C","shock",2,6,false,101),null);
const takes=new Set();
for(let i=0;i<3;i++){
  reaction(track,"A","idle",0,125+i,true);
  takes.add(JSON.stringify(reaction(track,"A","point",0,125.1+i,true)));
}
assert.equal(takes.size,3);
console.log("Motion paths, cuts, alternate takes, reduced motion and stable holds OK");
