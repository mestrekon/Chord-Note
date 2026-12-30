"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const A=require("../tab-analysis.js");
const lib=require("../library.js");
const standard=[64,59,55,50,45,40];
const body="e|------0---5\nB|----1------\nG|--2--------\nD|-----------\nA|0----------\nE|-----------";
test("TAB follows columns, frets and tuning across blocks",()=>{
  assert.deepEqual(A.parse(body, standard),[45,57,60,64,69]);
  const second="1--12h14\n---\n---\n---\n---\n---";
  assert.deepEqual(A.parse(second, standard),[65,76,78]);
  assert.equal(A.parse(body+"\n\n"+body, standard).length,10);
  assert.equal(A.parse("---\n---\n---\n---\n---\n0--",[64,59,55,50,45,38])[0],38);
  assert.throws(()=>A.parse(body.replace("5","25"),standard),/fret/);
  assert.throws(()=>A.parse("bad",standard),/rows/);
});
test("arpeggio keeps alternative scales and only recommends in-scale notes",()=>{
  const notes=A.parse(body,standard);
  const scales=A.rank(notes);
  assert.equal(scales[0].id,"9:aeolian");
  assert.ok(scales.some(s=>s.id==="0:ionian"));
  const chords=A.chords(notes,scales[0]);
  assert.equal(chords[0].name,"Am");
  assert.ok(chords[0].variants.some(v=>v.name==="Am7"));
  for(const s of scales) for(const c of A.chords(notes,s))
    assert.ok([...c.tones,...c.variants.map(v=>v.pitch)].every(n=>s.pitchClasses.includes(n)));
});
test("saved TAB retains its tuning, choice and toggle through rename and undo",()=>{
  let raw;
  const storage={getItem:()=>raw??null,setItem:(_,value)=>raw=value};
  const tab={body,tuningId:"standard",scaleId:"9:aeolian",label:"A minor",suggest:false};
  const item={kind:"tab",id:"t1",title:"Idea",tab,createdAt:1,updatedAt:1};
  lib.add(storage,item);
  lib.rename(storage,item.id,"Idea 2");
  const {removed}=lib.remove(storage,item.id);
  lib.add(storage,removed);
  assert.deepEqual(lib.read(storage).items[0].tab,tab);
  assert.throws(()=>lib.add(storage,{...item,tab:{...tab,body:""}}));
});

test("grid restores old TAB blocks, chords and fret positions after page boundaries",()=>{
  const rows=A.grid(body+"\n"+body);
  assert.deepEqual(A.parse(A.serialize(rows),standard), A.parse(body+"\n"+body,standard));
  rows[0][16]=24;
  rows[1][16]=0;
  rows[4][31]=12;
  const restored=A.grid(A.serialize(rows));
  assert.equal(restored[0][16],24);
  assert.equal(restored[1][16],0);
  assert.equal(restored[4][31],12);
  assert.deepEqual(A.parse(A.serialize(restored),standard).slice(-3),[88,59,57]);
});

test("TAB playback preserves open strings, chords, rests and page boundaries",()=>{
  const {tabSteps}=require("../tab-player.js");
  const rows=Array.from({length:6},()=>[]);
  rows[0][0]=0; rows[5][0]=3; rows[3][16]=2; rows[1][20]=null;
  const steps=tabSteps(rows,[64,59,55,50,45,38]);
  assert.equal(steps.length,17);
  assert.deepEqual(steps[0],[{midi:64,stringNumber:1},{midi:41,stringNumber:6}]);
  assert.deepEqual(steps[1],[]);
  assert.deepEqual(steps[16],[{midi:52,stringNumber:4}]);
});
test("TAB library keeps valid playback settings and tolerates old entries",()=>{
  let raw;
  const storage={getItem:()=>raw??null,setItem:(_,value)=>raw=value};
  const tab={body,tuningId:"standard",scaleId:"9:aeolian",label:"A minor",suggest:true,bpm:128,tone:"nylon"};
  lib.add(storage,{kind:"tab",id:"a",title:"Test",tab,createdAt:1,updatedAt:1});
  assert.deepEqual(lib.read(storage).items[0].tab,tab);
  lib.add(storage,{kind:"tab",id:"b",title:"Other",tab:{...tab,bpm:0,tone:"unknown"},createdAt:1,updatedAt:1});
  assert.equal(lib.read(storage).items[1].tab.bpm,undefined);
  assert.equal(lib.read(storage).items[1].tab.tone,undefined);
});
