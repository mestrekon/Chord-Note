const {test} = require("node:test");
const assert = require("node:assert/strict");
const P = require("../solo-preference.js");
const G = require("../solo.js");
const F = require("../solo-features.js");
const feedback = require("../solo-feedback.js");
const model = () => ({format:"chordnote-forest-v1",count:97,fields:[...P.fields],
  trees:Array.from({length:64},()=>[0,4,1,5])});
const input = {steps:[{root:0,pitchClasses:[0,4,7],notes:[60,64,67].map((midi,i)=>({midi,stringNumber:i+1}))}],
  scale:[0,2,4,5,7,9,11],tuning:[64,59,55,50,45,40],bars:4,seed:123};

test("forest validates schema, indices, depth and finite leaves",()=>{
  assert.equal(P.validate(model()).count,97);
  for(const bad of [NaN,0,6,[21,0,2,4],[0,Infinity,1,2],null]){
    const m=model();m.trees[0]=bad;assert.throws(()=>P.validate(m));
  }
  const m=model();m.fields.reverse();assert.throws(()=>P.validate(m));
  const deep=model();
  for(let i=0;i<6;i++) deep.trees[0]=[0,1,deep.trees[0],2];
  assert.throws(()=>P.validate(deep));
});

test("forest matches float32 splits, technique fields and absent beat attacks",()=>{
  const m=model(),f={techniqueRates:{mute:.5},strongBeatChordRate:null};
  assert.equal(P.predict(m,{...f,notesPerBar:4.00000001}),1);
  assert.equal(P.predict(m,{...f,notesPerBar:5}),5);
  m.trees.fill([14,-.5,[20,.45,2,3],4]);
  assert.equal(P.predict(m,f),3);
});

test("disabled selection preserves normal generation and enabled mode scores 18 takes",()=>{
  assert.deepEqual(P.select(input,null,[],G,F),G.generate(input));
  let count=0;
  const result=P.select(input,model(),G.techniques,G,{extract(t){count++;return F.extract(t);}});
  assert.equal(count,18);
  assert.deepEqual(result,P.select(input,model(),G.techniques,G,F));
  assert.deepEqual(result.variants.map(v=>v.id),["melodic","flowing","rhythmic"]);
  assert.equal(new Set(result.variants.map(v=>JSON.stringify(v.events))).size,3);
  assert.equal(result.seed,input.seed);
});

test("profile merge skips duplicates, keeps browser ratings and enforces capacity",()=>{
  const entry={take:{seed:42},stars:1};
  const next={take:{seed:43},stars:4};
  assert.deepEqual(feedback.mergeRows([entry],[{...entry,stars:5},next,next]),[next]);
  assert.equal(entry.stars,1);
  assert.throws(()=>feedback.mergeRows(Array(2000).fill(entry),[next]),/limit/);
});

test("archive feature extraction accepts historical lengths without changing the generator",()=>{
  for(const bars of [2,4,6,8,10,12]){
    const f=F.extract({bars,chords:[{midi:[60]}],events:[{tick:0,midi:60,durationTicks:1}]});
    assert.equal(f.notesPerBar,1/bars);
  }
  assert.throws(()=>G.generate({...input,bars:2}));
});
