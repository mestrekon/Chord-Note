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
  // Each style votes for scale-compatible candidates. Offsets are relative
  // to the current chord root. Equal weights make blends order independent.
  const styles = {
    Rock:  { tones:[0, 7], motion:1.35, rests:.8, accents:[0, 4] },
    Blues: { tones:[3, 5, 6, 10], motion:.95, rests:1.55, accents:[2, 6] },
    Metal: { tones:[0, 1, 7], motion:1.65, rests:.35, accents:[0, 3, 4] },
    Jazz:  { tones:[3, 4, 10, 11], motion:1.1, rests:1.15, accents:[1, 3, 5, 7] }
  };
  const genres = Object.freeze(Object.keys(styles));
  function blend(selected) {
    const active = genres.filter(name => selected.includes(name));
    const mean = (score, fallback) => active.length
      ? active.reduce((sum, name) => sum + score(styles[name]), 0) / active.length : fallback;
    return {
      motion: mean(style => style.motion, 1),
      rests: mean(style => style.rests, 1),
      bonus: Array.from({length:12}, (_,i) => mean(style => style.tones.includes(i) ? 3 : 0, 0)),
      accents: Array.from({length:8}, (_,i) => mean(style => style.accents.includes(i) ? 1.22 : .93, 1))
    };
  }
  const validPitch = value => Number.isInteger(value) && value >= 0 && value < 12;
  function validate({ steps, scale, tuning, bars, seed, speed = "medium", genres: selected = [] }) {
    if (!["slow", "medium", "fast"].includes(speed)) throw new SoloError("speed");
    if (!Array.isArray(selected) || selected.some(id => !genres.includes(id))) throw new SoloError("genre");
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
    // A bounded lead register on all six strings, frets 5–12. These are suggestions,
    // not an assertion that every transition suits every player's technique.
    tuning.forEach((open, index) => {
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
  // Keep the backing clock in eighth notes. Half a tick is a sixteenth.
  function phraseRhythm(profile, speed, rng) {
    if (speed === "medium") return rhythm(profile, rng);
    const lengths = speed === "slow"
      ? { melodic:[4, 2], flowing:[3, 3], rhythmic:[2, 1, 3] }
      : { melodic:[1, 1, 1.5, .5, 1, 1], flowing:[.5, .5, 1, .5, .5, .5, .5, 1, .5, .5],
          rhythmic:[.5, .5, 1, .5, 1, .5, .5, .5, 1] };
    const pattern = [...lengths[profile.id]];
    if (speed === "fast") {
      if (rng() < .5) pattern.reverse();
      if (rng() < profile.restChance) pattern.splice(1, 0, pattern.pop());
    }
    let tick = 0;
    return [...pattern, 2].map((durationTicks, i) => {
      const rest = i === 1 && (profile.id === "rhythmic" || (profile.id === "melodic" && speed === "slow"));
      const group = { tick, durationTicks, rest };
      tick += durationTicks;
      return group;
    });
  }
  function generate(input) {
    validate(input);
    const { steps, scale, tuning, bars, seed } = input;
    const speed = input.speed ?? "medium";
    const style = blend(input.genres ?? []);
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
      // Start phrases in different registers. A soft contour nudges later
      // notes across the neck without imposing any string quota.
      const startString = Math.floor(rng() * 6);
      let anchor = tuning[startString] + 8;
      let sameString = 0;
      const motif = Array.from({ length: 4 }, () => rng() < .5 ? -1 : 1);
      for (let bar = 0; bar < bars; bar++) {
        const step = steps[bar % steps.length];
        if (bar > 0) {
          const shift = (rng() < .5 ? -1 : 1) * (5 + rng() * 6);
          anchor = Math.max(tuning[5] + 6, Math.min(tuning[0] + 10, previous.midi + shift));
        }
        const common = step.pitchClasses.filter(pitch => scale.includes(pitch));
        const plan = phraseRhythm({ ...profile, restChance: profile.restChance * style.rests }, speed, rng);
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
          const desired = previous ? previous.midi + direction * profile.motion * style.motion * (strong ? 1 : 2) : anchor;
          const ranked = candidates.map(position => {
            const jump = previous ? Math.abs(position.midi - previous.midi) : 0;
            const travel = previous ? Math.abs(position.fret - previous.fret) * .45 + Math.abs(position.stringNumber - previous.stringNumber) * 1.1 : 0;
            const interval = (position.midi - step.root + 12) % 12;
            const repeat = previous?.stringNumber === position.stringNumber ? Math.min(6, sameString * 1.35) : 0;
            const contour = Math.abs(position.midi - anchor) * (event.tick === 0 ? .95 : .38);
            const cost = Math.abs(position.midi - desired) + contour + repeat - style.bonus[interval]
              + travel + Math.max(0, jump - 5) * 2 + (jump === 0 ? 3 : 0) + rng() * 2.4;
            return { ...position, cost };
          }).sort((a, b) => a.cost - b.cost);
          const chosen = ranked[0];
          if (!chosen) throw new SoloError("register");
          events.push({ tick, durationTicks: event.durationTicks, midi: chosen.midi, stringNumber: chosen.stringNumber, fret: chosen.fret, bar });
          if (input.genres?.length) events.at(-1).accent = Number.isInteger(event.tick) ? style.accents[event.tick] : .9;
          sameString = previous?.stringNumber === chosen.stringNumber ? sameString + 1 : 1;
          previous = chosen;
        });
      }
      return { id: profile.id, bars, totalTicks: bars * 8, events, backing: backing.map(step => ({ ...step, notes: step.notes.map(note => ({ ...note })) })) };
    });
    return { seed, bars, speed, genres: genres.filter(id => input.genres?.includes(id)), tuning: [...tuning], scale: [...scale], warnings, variants };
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
  return Object.freeze({ generate, validate, SoloError, genres, techniques, articulate });
})();
if (typeof module !== "undefined" && module.exports) module.exports = SoloGenerator;
