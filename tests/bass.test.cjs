"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const GuitarTones = require("../tones.js");
const {tabTiming} = require("../tab-player.js");
const {encode} = require("../tab-midi.js");

test("the three workspaces inherit the old preference and keep independent instruments", () => {
  const saved = new Map([["chordnote.tone","nylon"]]);
  const storage = {getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)};
  const open = page => GuitarTones.create({storage,page,notify(){}});
  open("board").select("bass");
  open("solo").select("drive");
  assert.equal(open("board").selected(),"bass");
  assert.equal(open("solo").selected(),"drive");
  assert.equal(open("tab").selected(),"nylon");
});

test("live and studio bass play a guitar shape down one octave, including saved takes", async () => {
  const rate = 8000;
  const samples = new Float32Array(12 * 4 * rate);
  samples.fill(.25,0,4 * rate);
  const bank = GuitarTones.create({
    storage:{getItem:()=>null,setItem(){}},ask:()=>true,notify(){},
    download:async url=>assert.equal(url,"./samples/bass.mp3")
  });
  const ctx = {decodeAudioData:async()=>({sampleRate:rate,getChannelData:()=>samples})};
  bank.select("bass");
  const render = await bank.prepare(ctx);
  assert.equal(render(40,rate)[100],.25);
  assert.equal(render.raw(40,rate)[100],.25);
  assert.equal(render(41,rate)[100],0);
  bank.select("steel");
  assert.equal(await bank.prepare(ctx,null,"bass"),render);
  assert.equal(bank.selected(),"steel");
});

test("bass TAB MIDI exports the fingered program and sounding notes without changing the TAB", () => {
  const steps = tabTiming([[0],[],[],[],[],[0]],[64,59,55,50,45,40],[]);
  const data = Buffer.from(encode(steps,{bpm:100,tone:"bass"}));
  for (const [ch,midi] of [[0,52],[5,28]]) {
    assert.ok(data.includes(Buffer.from([192+ch,33])));
    assert.ok(data.includes(Buffer.from([144+ch,midi,96])));
    assert.ok(data.includes(Buffer.from([128+ch,midi,0])));
  }
  assert.equal(steps[0].voices[0].midi,64);
});

test("instrument changes remember valid sounds independently across reloads", () => {
  const saved = new Map();
  const storage = {getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)};
  const open = () => GuitarTones.create({storage,page:"board",notify(){}});
  const first=open();
  first.select("nylon");
  first.chooseInstrument("electric");
  assert.equal(first.selected(),"drive");
  first.select("dist");
  first.chooseInstrument("bass");
  assert.equal(first.selected(),"bass");
  const next=open();
  next.chooseInstrument("acoustic");
  assert.equal(next.selected(),"nylon");
  next.chooseInstrument("electric");
  assert.equal(next.selected(),"dist");
});

test("declining bass samples preserves the board and plays the correct octave offline", async () => {
  const bank = GuitarTones.create({storage:{getItem:()=>null,setItem(){}},ask:()=>false,notify(){}});
  bank.select("bass");
  const render = await bank.prepare({},midi=>midi);
  assert.equal(bank.selected(),"bass");
  assert.deepEqual([40,45,50,55].map(render),[28,33,38,43]);
});

test("four-string voicings keep inversions and chord tones across every tuning", () => {
  const src=require("node:fs").readFileSync(require.resolve("../guitar.js"),"utf8");
  const {bassShape,getSelectedNotes,Tunings}=require("node:vm").runInNewContext(
    src+"\n({bassShape,getSelectedNotes,Tunings})");
  for (const {id} of Tunings) {
    for (const input of [[0,1,0,2,3,0],[0,0,0,2,3,null],[0,1,0,2,0,null],[2,1,2,1,3,null],[1,2,3,4,5,6]]) {
      const output=bassShape(input,id);
      assert.equal(output[0],null);
      assert.equal(output[1],null);
      const pitches=shape=>[...new Set(getSelectedNotes(shape,"sharp",id).sort((a,b)=>a.midi-b.midi).map(n=>n.pitchClass))];
      const before=pitches(input), after=pitches(output);
      assert.equal(after[0],before[0]);
      assert.equal(after.length,Math.min(4,before.length));
      assert.ok(after.every(p=>before.includes(p)));
    }
  }
});
