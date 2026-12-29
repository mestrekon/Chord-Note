"use strict";

// Detect only supported pitches in the supplied recording. Times are seconds.
const MidiTranscriber = (() => {
  const rate = 12000, hop = 240, size = 2048, windowSize = 1024;
  const step = hop / rate;
  const hann = Float64Array.from({ length: windowSize }, (_, i) =>
    .5 - .5 * Math.cos(2 * Math.PI * i / (windowSize - 1)));

  function detect(samples, poly, fft, progress = () => {}) {
    const re = new Float64Array(size), im = new Float64Array(size);
    const power = new Float64Array(size / 2);
    const active = new Map(), notes = [];
    const duration = samples.length / rate;
    let peak = 0;
    for (const v of samples) peak = Math.max(peak, Math.abs(v));
    const gate = Math.max(.0007, peak * .009);

    function finish(pitch, item) {
      active.delete(pitch);
      if (item.hits < 3) return;
      notes.push({ pitch, start: item.start, end: Math.min(duration, item.end),
        velocity: Math.min(120, Math.round(32 + 88 * Math.sqrt(item.level / peak))) });
    }
    for (let offset = 0; offset < samples.length; offset += hop) {
      if (offset % (hop * 100) === 0) progress(Math.floor(100 * offset / samples.length));
      const time = offset / rate;
      re.fill(0); im.fill(0);
      let sum = 0;
      for (let i = 0; i < windowSize; i++) {
        const x = (samples[offset + i - windowSize / 2] || 0) * hann[i];
        re[i] = x;
        sum += x * x;
      }
      const level = Math.sqrt(sum / (windowSize * .375));
      const found = [];
      if (level > gate) {
        fft(re, im);
        let max = 0;
        for (let i = 1; i < power.length; i++) {
          power[i] = re[i] ** 2 + im[i] ** 2;
          max = Math.max(max, power[i]);
        }
        // Interpolate local peaks and reject diffuse noise and likely overtones.
        const peaks = [];
        for (let i = 10; i <= 360; i++) {
          const p = power[i];
          if (p < max * .045 || p < sum * 14 || p <= power[i-1] || p < power[i+1]) continue;
          const a = Math.log(power[i-1]+1e-16), b = Math.log(p), c = Math.log(power[i+1]+1e-16);
          const hz = (i + .5 * (a-c) / (a-2*b+c)) * rate / size;
          const pitch = Math.round(69 + 12 * Math.log2(hz / 440));
          if (peaks.some(low => {
            const ratio = hz / low.hz, harmonic = Math.round(ratio);
            return harmonic >= 2 && harmonic <= 9 && Math.abs(ratio / harmonic - 1) < .022 && low.p > p * .24;
          })) continue;
          peaks.push({ pitch, hz, p });
        }
        peaks.sort((a,b) => b.p - a.p);
        for (const candidate of peaks) {
          if (!found.includes(candidate.pitch)) found.push(candidate.pitch);
          if (found.length === (poly ? 6 : 1)) break;
        }
      }
      for (const [pitch, item] of active) {
        if (!found.includes(pitch) && ((!poly && found.length) || time - item.end > .035)) finish(pitch, item);
      }
      for (const pitch of found) {
        const item = active.get(pitch) || { start:time, level:0, hits:0 };
        item.hits++;
        item.end = time + step;
        item.level = Math.max(item.level, level);
        active.set(pitch, item);
      }
    }
    for (const [pitch, item] of active) finish(pitch, item);
    return notes.sort((a,b) => a.start - b.start || a.pitch - b.pitch);
  }

  // SMF type 0. A fixed tempo and tick resolution preserve real-time offsets.
  function encode(notes, duration) {
    const events = [];
    for (const n of notes) {
      events.push([Math.round(n.start * 960), 0x90, n.pitch, n.velocity],
                  [Math.round(n.end * 960), 0x80, n.pitch, 0]);
    }
    events.sort((a,b) => a[0]-b[0] || a[1]-b[1]);
    const track = [0, 255, 81, 3, 7, 161, 32];
    let last = 0;
    function delta(tick) {
      let v = tick - last;
      last = tick;
      const bytes = [v & 127];
      while ((v >>>= 7)) bytes.unshift(128 | (v & 127));
      track.push(...bytes);
    }
    for (const [tick,status,pitch,velocity] of events) {
      delta(tick);
      track.push(status,pitch,velocity);
    }
    delta(Math.max(last, Math.round(duration * 960)));
    track.push(255,47,0);
    const length = track.length;
    const data = new Uint8Array(22 + length);
    data.set([77,84,104,100,0,0,0,6,0,0,0,1,1,224,77,84,114,107,
      length>>>24,length>>>16,length>>>8,length]);
    data.set(track,22);
    return data;
  }
  return { rate, detect, encode };
})();
if (typeof module !== "undefined") module.exports = MidiTranscriber;
else {
  importScripts("./song-analyzer.js?v=0.8.0");
  self.onmessage = ({data:{samples,poly}}) => {
    const duration = samples.length / MidiTranscriber.rate;
    const notes = MidiTranscriber.detect(samples,poly,SongAnalyzer.fft,progress=>postMessage({progress}));
    const bytes = MidiTranscriber.encode(notes,duration);
    postMessage({notes,bytes,duration},[bytes.buffer]);
  };
}
