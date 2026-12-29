"use strict";

// Shannon entropy in bits: a constant sequence has zero uncertainty.
const SoloFeatures = (() => {
  function entropy(values) {
    const counts = new Map();
    for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
    let bits = 0;
    for (const count of counts.values()) {
      const probability = count / values.length;
      bits -= probability * Math.log2(probability);
    }
    return bits;
  }

  function extract({events, chords, bars}) {
    const notes = events.filter(event => event.midi !== null);
    const count = notes.length;
    if (!count || !chords?.length || ![2,4,6,8,10,12].includes(bars)) throw new Error("invalid take");
    const pitchClasses = Array(12).fill(0);
    const techniqueRates = { hammer:0, pull:0, slide:0, bend:0, vibrato:0, mute:0 };
    const intervals = [], gaps = [], motifs = new Set();
    const harmony = chords.map(chord => new Set(chord.midi.map(midi => midi % 12)));
    let sounding = 0, aligned = 0, strong = 0, strongMatches = 0, offbeats = 0, decorated = 0;
    notes.forEach((note,index) => {
      const pc = note.midi % 12;
      const bar = Math.floor(note.tick / 8);
      const matches = harmony[bar % harmony.length].has(pc);
      pitchClasses[pc]++;
      sounding += note.durationTicks;
      if (matches) aligned += note.durationTicks;
      if (note.tick % 2 === 0) {
        strong++;
        if (matches) strongMatches++;
      } else offbeats++;
      if (Object.hasOwn(techniqueRates,note.technique)) {
        techniqueRates[note.technique]++;
        decorated++;
      }
      if (index) {
        const prev = notes[index-1];
        intervals.push(note.midi - prev.midi);
        gaps.push(note.tick - prev.tick);
      }
      // Three signed intervals encode a four-note shape independent of key.
      if (index >= 3) motifs.add(intervals.slice(-3).join(","));
    });
    for (const id of Object.keys(techniqueRates)) techniqueRates[id] /= count;
    const pitches = notes.map(n=>n.midi);
    return {
      notesPerBar:count/bars, pitchSpan:Math.max(...pitches)-Math.min(...pitches),
      strings:new Set(notes.map(n=>n.stringNumber)).size,
      meanLeap:intervals.reduce((s,n)=>s+Math.abs(n),0)/Math.max(1,intervals.length),
      restFraction:1-sounding/(bars*8),
      pitchClassDistribution:pitchClasses.map(n=>n/count),
      pitchClassEntropy:entropy(notes.map(n=>n.midi%12)),
      melodicEntropy:entropy(intervals), rhythmEntropy:entropy(gaps),
      durationEntropy:entropy(notes.map(n=>n.durationTicks)),
      offbeatRate:offbeats/count,
      repeatedNoteRate:intervals.filter(n=>n===0).length/Math.max(1,intervals.length),
      motifRepeatRate:count<4 ? 0 : 1-motifs.size/(count-3),
      techniqueRate:decorated/count, techniqueRates,
      chordToneFraction:aligned/sounding,
      strongBeatChordRate:strong ? strongMatches/strong : null
    };
  }
  return Object.freeze({extract,entropy});
})();
if (typeof module !== "undefined" && module.exports) module.exports = SoloFeatures;
