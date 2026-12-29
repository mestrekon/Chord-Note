const test = require("node:test");
const assert = require("node:assert/strict");
const G=require("../solo.js"), P=require("../solo-preference.js");
const model=require("../preference-model.js"), F=require("../solo-features.js");
const Audio=require("../solo-audio.js"), Studio=require("../studio-audio.js");
const Library=require("../library.js");
const chord={root:0,pitchClasses:[0,4,7],notes:[60,64,67].map((midi,i)=>({midi,stringNumber:i+1}))};
const input={steps:[chord],scale:[0,2,4,5,7,9,11],tuning:[64,59,55,50,45,40],seed:4924,bars:4};

test("bundled forest contains inference data only and ranks all five lengths",()=>{
  assert.deepEqual(Object.keys(model).sort(),["count","fields","format","trees"]);
  assert.equal(P.validate(model).count,97);
  for(const bars of [4,6,8,10,12]){
    const result=P.select({...input,bars,steps:Array(bars).fill(chord),genres:G.genres,guitarJam:true},model,G.techniques,G,F);
    assert.equal(result.preferenceCount,97);
    assert.equal(result.variants.length,3);
    for(const v of result.variants) {
      assert.equal(v.events.reduce((a,e)=>a+e.durationTicks,0),bars*8);
      assert.equal(v.backing.length,bars);
      assert.ok(v.events.filter(e=>e.midi!==null && e.tick%2===0).every(e=>chord.pitchClasses.includes(e.midi%12)));
    }
  }
  for(const bars of [2,5,7,14]) assert.throws(()=>G.generate({...input,bars}));
});

test("long performances round-trip through the library with all eight genres",()=>{
  const v=G.generate({...input,bars:12,genres:G.genres,speed:"fast"}).variants[1];
  const step={selection:[0,1,0,2,3,null],tuningId:"standard",chordId:"C",contextId:null,label:"C",accidental:"sharp"};
  const solo={...v,bpm:90,tuningId:"standard",accidental:"sharp",speed:"fast",backing:true};
  let raw=null;
  const store={getItem:()=>raw,setItem:(k,s)=>{raw=s}};
  Library.add(store,{kind:"solo",id:"v74",steps:Array(12).fill(step),keyId:null,title:"Test",createdAt:1,updatedAt:1,solo});
  const loaded=Library.read(store).items[0].solo;
  assert.equal(loaded.bars,12);
  assert.deepEqual(loaded.genres,G.genres);
  assert.equal(loaded.events.length,v.events.length);
});

const voice=Object.assign((midi,rate)=>Float32Array.from({length:rate},(_,i)=>.1*Math.sin(i*midi/180)),{studioTone:"dist"});
test("stereo WAV stems align and sum to the mix",async()=>{
  const v=G.generate({...input,genres:["Metal"]}).variants[0];
  const opts={bpm:174,synthesize:voice,yieldTask:async()=>{}};
  const mix=await Audio.render(v,opts);
  const lead=await Studio.render(v,{...opts,part:"lead"});
  const backing=await Studio.render(v,{...opts,part:"backing"});
  assert.equal(mix.sampleRate,44100);
  assert.ok(mix.samples.some((x,i)=>x!==mix.right[i]));
  for(const channel of ["samples","right"]) {
    assert.ok(mix[channel].every((x,i)=>Math.abs(x)<=.891 && Math.abs(x-lead[channel][i]-backing[channel][i])<1e-6));
  }
  const header=new DataView(Studio.wav(mix));
  assert.equal(header.getUint16(22,true),2);
  assert.equal(header.getUint32(40,true),mix.samples.length*4);
  assert.equal(await Audio.render(v,{...opts,cancelled:()=>true}),null);
});

test("all studio voices yield distinct audio on the same performance",async()=>{
  const v=G.generate({...input,genres:["Funk"]}).variants[0];
  const tones=[];
  for(const studioTone of ["steel","drive","dist"]){
    const synthesize=Object.assign((m,r)=>voice(m,r),{studioTone});
    const a=await Studio.render(v,{bpm:200,synthesize,yieldTask:async()=>{}});
    assert.ok(a.samples.every(Number.isFinite));
    tones.push(a.samples[7000]);
  }
  assert.equal(new Set(tones).size,3);
});
