"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { detect, encode, rate } = require("../midi-worker.js");
const { fft } = require("../song-analyzer.js");

function tone(frequencies, poly = false) {
  const samples = Float32Array.from({length:rate}, (_,i) =>
    i < .2*rate || i > .8*rate ? 0 :
      frequencies.reduce((x,hz) => x + .2*Math.sin(2*Math.PI*hz*i/rate),0));
  return detect(samples,poly,fft);
}

test("silent PCM produces no notes", () => assert.deepEqual(tone([],true),[]));
test("melody extraction preserves silence on both sides of an isolated A4", () => {
  const notes = tone([440,880]);
  assert.deepEqual(notes.map(n=>n.pitch),[69]);
  assert.ok(Math.abs(notes[0].start-.2)<.05 && Math.abs(notes[0].end-.8)<.05);
});
test("polyphonic mode recognizes a simultaneous triad", () => {
  assert.deepEqual(tone([261.63,329.63,392],true).map(n=>n.pitch).sort(), [60,64,67]);
});
test("SMF type 0 includes note off and end of track with correct byte count", () => {
  const bytes = encode([{pitch:69,start:0,end:.5,velocity:96}],1);
  assert.equal(Buffer.from(bytes.slice(0,4)).toString(),"MThd");
  assert.equal(new DataView(bytes.buffer).getUint32(18),bytes.length-22);
  assert.deepEqual([...bytes.slice(29)],[0,144,69,96,131,96,128,69,0,131,96,255,47,0]);
});
