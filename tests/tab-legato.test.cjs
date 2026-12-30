"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {tabTiming,tabArticulation}=require("../tab-player.js");
const {encode}=require("../tab-midi.js");

test("hammer and pull play the target sample directly with distinct attacks",()=>{
  function render(technique) {
    const ramps=[];
    const param={value:1,setValueAtTime(){},linearRampToValueAtTime(v,t){ramps.push([v,t]);},exponentialRampToValueAtTime(){}};
    const filter={Q:{},frequency:param,connect(){}};
    let offset;
    const source={context:{createBiquadFilter:()=>filter},disconnect(){},connect(){},start(t,s){offset=s;},stop(){}};
    tabArticulation([{technique,beats:.5,stringNumber:1,delta:technique==="hammer"?4:-4}],.5)(source,{gain:param},0,1);
    return {offset,peak:ramps[0][0],attack:ramps[0][1]};
  }
  const h=render("hammer"),p=render("pull");
  assert.ok(h.offset>p.offset && h.attack>p.attack && h.peak<p.peak);
});

test("finger transitions use discrete MIDI notes without pitch wheel or range changes",()=>{
  const steps=tabTiming([[5,10,5]],[64],[[0,1,8,"hammer"],[0,2,8,"pull"]]);
  const data=Buffer.from(encode(steps,{bpm:120,tone:"steel"}));
  assert.ok(data.includes(Buffer.from([144,74,76])));
  assert.ok(data.includes(Buffer.from([144,69,88])));
  assert.deepEqual([...data.subarray(29)],[
    0,192,25, 0,144,69,96, 129,112,128,69,0,
    0,144,74,76, 129,112,128,74,0,
    0,144,69,88, 129,112,128,69,0, 0,255,47,0
  ]);
});
