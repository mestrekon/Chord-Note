"use strict";

// Original rule-based phrases. No song, lick catalog, or trained model is used.
// One tick is an eighth note; every bar contains exactly eight ticks (4/4).
const SoloGenerator = (() => {
  class SoloError extends Error {
    constructor(code) { super(code); this.code = code; }
  }
  const profiles = Object.freeze([
    { id: "melodic", lengths: [2, 3, 4], restChance: .13, motion: 1 },
    { id: "flowing", lengths: [1, 1, 2], restChance: 0, motion: 1.5 },
    { id: "rhythmic", lengths: [1, 2, 3], restChance: .24, motion: 2 }
  ]);
  const validPitch = value => Number.isInteger(value) && value >= 0 && value < 12;
  function validate({ steps, scale, tuning, bars, seed }) {
    if (!Array.isArray(steps) || !steps.length) throw new SoloError("empty");
    if (![4, 8].includes(bars) || steps.length > bars) throw new SoloError("length");
    if (!Array.isArray(scale) || scale.length < 2 || scale.length > 12 || !scale.every(validPitch) || new Set(scale).size !== scale.length) throw new SoloError("scale");
    if (!Array.isArray(tuning) || tuning.length !== 6 || !tuning.every(note => Number.isInteger(note) && note >= 24 && note <= 88)) throw new SoloError("tuning");
    if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new SoloError("seed");
    steps.forEach(step => {
      if (!step || !validPitch(step.root) || !Array.isArray(step.pitchClasses) || !step.pitchClasses.length || !step.pitchClasses.every(validPitch) || !Array.isArray(step.notes) || !step.notes.length || step.notes.length > 6) throw new SoloError("chord");
      const strings = new Set();
      step.notes.forEach(note => {
        if (!note || !Number.isInteger(note.midi) || note.midi < 0 || note.midi > 127 || !Number.isInteger(note.stringNumber) || note.stringNumber < 1 || note.stringNumber > 6 || strings.has(note.stringNumber)) throw new SoloError("chord");
        strings.add(note.stringNumber);
      });
      const actual = [...new Set(step.notes.map(note => note.midi % 12))];
      if (actual.some(pitch => !step.pitchClasses.includes(pitch)) || step.pitchClasses.some(pitch => !actual.includes(pitch))) throw new SoloError("chord");
      if (!actual.some(pitch => scale.includes(pitch))) throw new SoloError("overlap");
    });
  }
  function random(seed) {
    let value = seed >>> 0;
    return () => { value = (Math.imul(1664525, value) + 1013904223) >>> 0; return value / 4294967296; };
  }
  function positions(scale, tuning) {
    const result = [];
    // A bounded lead register on strings 1–4, frets 5–12. These are suggestions,
    // not an assertion that every transition suits every player's technique.
    tuning.slice(0, 4).forEach((open, index) => {
      for (let fret = 5; fret <= 12; fret++) if (scale.includes((open + fret) % 12)) result.push({ midi: open + fret, stringNumber: index + 1, fret });
    });
    return result;
  }
  function rhythm(profile, rng) {
    const events = [];
    let tick = 0;
    while (tick < 6) {
      if (profile.id === "rhythmic" && tick < 2) {
        events.push({ tick, durationTicks: 1, rest: tick === 1 }); tick++; continue;
      }
      const choices = profile.lengths.filter(length => length <= 6 - tick);
      const length = choices.length ? choices[Math.floor(rng() * choices.length)] : 1;
      const rest = tick > 0 && rng() < profile.restChance && !events.at(-1).rest;
      events.push({ tick, durationTicks: length, rest });
      tick += length;
    }
    events.push({ tick: 6, durationTicks: 2, rest: false });
    return events;
  }
  function generate(input) {
    validate(input);
    const { steps, scale, tuning, bars, seed } = input;
    const pool = positions(scale, tuning);
    if (!pool.length) throw new SoloError("register");
    const warnings = steps.flatMap((step, index) => {
      const outside = step.pitchClasses.filter(pitch => !scale.includes(pitch));
      return outside.length ? [{ index, outside: [...outside] }] : [];
    });
    const backing = Array.from({ length: bars }, (_, index) => ({
      tick: index * 8, durationTicks: 8, stepIndex: index % steps.length,
      notes: steps[index % steps.length].notes.map(note => ({ midi: note.midi, stringNumber: note.stringNumber }))
    }));
    const variants = profiles.map((profile, variantIndex) => {
      const rng = random((seed + Math.imul(variantIndex + 1, 2654435761)) >>> 0);
      const events = [];
      let previous = null;
      const motif = Array.from({ length: 4 }, () => rng() < .5 ? -1 : 1);
      for (let bar = 0; bar < bars; bar++) {
        const step = steps[bar % steps.length];
        const common = step.pitchClasses.filter(pitch => scale.includes(pitch));
        const plan = rhythm(profile, rng);
        plan.forEach((event, eventIndex) => {
          const tick = bar * 8 + event.tick;
          if (event.rest) { events.push({ tick, durationTicks: event.durationTicks, midi: null, stringNumber: null, fret: null, bar }); return; }
          const cadence = event.tick === 6;
          const strong = event.tick % 2 === 0;
          const direction = motif[eventIndex % motif.length] * (bar % 4 < 2 ? 1 : -1);
          let candidates = pool.filter(position => !strong || common.includes(position.midi % 12));
          if (cadence) {
            const target = common.includes(step.root) ? step.root : common[0];
            candidates = candidates.filter(position => position.midi % 12 === target);
          }
          const desired = previous ? previous.midi + direction * profile.motion * (strong ? 1 : 2) : tuning[1] + 7 + variantIndex;
          const ranked = candidates.map(position => {
            const jump = previous ? Math.abs(position.midi - previous.midi) : 0;
            const travel = previous ? Math.abs(position.fret - previous.fret) * .45 + Math.abs(position.stringNumber - previous.stringNumber) * 1.1 : 0;
            const cost = Math.abs(position.midi - desired) + travel + Math.max(0, jump - 5) * 3 + (jump === 0 ? 1.7 : 0) + rng() * 1.8;
            return { ...position, cost };
          }).sort((a, b) => a.cost - b.cost);
          const chosen = ranked[0];
          if (!chosen) throw new SoloError("register");
          events.push({ tick, durationTicks: event.durationTicks, midi: chosen.midi, stringNumber: chosen.stringNumber, fret: chosen.fret, bar });
          previous = chosen;
        });
      }
      return { id: profile.id, bars, totalTicks: bars * 8, events, backing: backing.map(step => ({ ...step, notes: step.notes.map(note => ({ ...note })) })) };
    });
    return { seed, bars, tuning: [...tuning], scale: [...scale], warnings, variants };
  }
  const techniques = Object.freeze(["hammer", "pull", "slide", "bend", "vibrato", "mute"]);

  // Decorate a fresh copy so switching techniques never rerolls the phrase.
  function articulate(variant, scale, enabled) {
    const counts = Object.fromEntries(techniques.map(id => [id, 0]));
    const events = [];
    for (const original of variant.events) {
      const event = { ...original };
      const prev = events.at(-1);
      events.push(event);
      if (event.midi === null) continue;
      const choices = [];
      const add = (id, from = event.fret) => {
        if (enabled.includes(id)) choices.push({ id, from });
      };
      if (prev?.bar === event.bar && prev.stringNumber === event.stringNumber &&
          !["bend", "mute"].includes(prev.technique)) {
        const delta = event.fret - prev.fret;
        if (delta && Math.abs(delta) <= 3) add(delta > 0 ? "hammer" : "pull", prev.fret);
        if (Math.abs(delta) >= 2 && Math.abs(delta) <= 5) add("slide", prev.fret);
      }
      if (event.durationTicks >= 2) {
        const distance = [2, 1].find(n => event.fret - n >= 5 && scale.includes((event.midi - n) % 12));
        if (event.stringNumber <= 3 && distance) add("bend", event.fret - distance);
        add("vibrato");
      } else add("mute");

      // Prefer unused gestures, leaving space for ordinary picked notes.
      const best = choices.sort((a,b) => counts[a.id] - counts[b.id])[0];
      if (!best || (counts[best.id] && (prev?.technique || event.tick % 3 === 0))) continue;
      event.technique = best.id;
      event.fromFret = best.from;
      counts[best.id]++;
    }
    return { ...variant, events };
  }
  return Object.freeze({ generate, validate, SoloError, techniques, articulate });
})();
if (typeof module !== "undefined" && module.exports) module.exports = SoloGenerator;
