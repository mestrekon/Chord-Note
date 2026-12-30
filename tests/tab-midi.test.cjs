"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {tabTiming}=require("../tab-player.js");
const {encode}=require("../tab-midi.js");
const tuning=[64,59,55,50,45,38];

test("TAB MIDI exports simultaneous unisons on distinct channels, tempo and guitar program",()=>{
  const steps=tabTiming([[0],[5],[],[],[],[]],tuning,[]);
  const data=Buffer.from(encode(steps,{bpm:100,tone:"drive"}));
  assert.equal(data.toString("ascii",0,4),"MThd");
  assert.equal(data.readUInt16BE(12),480);
  assert.equal(data.readUInt32BE(18),data.length-22);
  assert.equal(data.readUIntBE(26,3),600000);
  for(const ch of [0,1]) {
    assert.ok(data.includes(Buffer.from([192+ch,29])));
    assert.ok(data.includes(Buffer.from([144+ch,64,96])));
    assert.ok(data.includes(Buffer.from([128+ch,64,0])));
  }
  assert.deepEqual([...data.subarray(-3)],[255,47,0]);
});
test("TAB MIDI exports late Drop D notes and preserves empty columns",()=>{
  const line=[];
  line[16]=0;
  const data=Buffer.from(encode(tabTiming([[],[],[],[],[],line],tuning,[[5,16,4,""]]),{bpm:120,tone:"steel"}));
  assert.ok(data.includes(Buffer.from([0x9e,0,149,38,96,0x83,0x60,133,38,0])));
});
test("slide uses a pitch wheel on the affected string and resets at release",()=>{
  const data=Buffer.from(encode(tabTiming([[3,7],[],[],[],[],[]],tuning,[[0,1,8,"slide"]]),{bpm:90,tone:"nylon"}));
  assert.ok(data.includes(Buffer.from([224,0,0,0,144,71,96])));
  assert.ok(data.includes(Buffer.from([128,71,0,0,224,0,64])));
});
