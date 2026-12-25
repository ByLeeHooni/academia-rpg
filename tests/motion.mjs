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
      assert(Math.abs(value.roll)<.15 && Math.abs(value.push)<.26);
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
assert.deepEqual(reaction(track,"A","shock",0,1.22,true),previous);
assert.equal(reaction(track,"A","shock",0,4,true),null);
assert.equal(reaction(track,"A","shock",0,5,true),null);
assert.equal(reaction(track,"B","happy",9,6,true,.8),null);
assert(reaction(track,"B","happy",9,7,true));
assert.equal(reaction(track,"B","angry",9,7.1,false),null);
assert.equal(reaction(track,"B","angry",9,7.2,true),null);
console.log("176 distinct seat/pose paths, bounds, interruption, timing and reduced motion OK");
