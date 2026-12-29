"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const GuitarTones = require("../tones.js");

test("overdrive loads its electric bank for both live and saved playback", async () => {
  const requests = [];
  const bank = GuitarTones.create({
    storage: { getItem: () => null, setItem() {} },
    ask: () => true, notify() {},
    download: async url => { requests.push(url); }
  });
  const rate = 8000;
  const samples = new Float32Array(19 * 4 * rate);
  // The 19th electric sample maps to MIDI 85.
  samples.fill(0.25, 18 * 4 * rate);
  const context = { decodeAudioData: async () => ({ sampleRate: rate, getChannelData: () => samples }) };
  bank.select("drive");
  const drive = await bank.prepare(context);
  assert.equal(drive.studioTone, "drive");
  assert.equal(drive(85, rate)[100], 0.25);
  bank.select("steel");
  const steel = await bank.prepare(context);
  assert.equal(steel(85, rate)[100], 0);
  assert.equal(await bank.prepare(context, null, "drive"), drive);
  assert.deepEqual(requests, ["./samples/drive.mp3", "./samples/steel.mp3"]);
});
