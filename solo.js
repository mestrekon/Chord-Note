"use strict";

// Original phrases with optional learned interval preferences.
// One tick is an eighth note; every bar contains exactly eight ticks (4/4).
const SoloGenerator = (() => {
  class SoloError extends Error {
    constructor(code) { super(code); this.code = code; }
  }
  const profiles = [
    { id:"melodic", slow:[2,3], medium:[4,5], fast:[6,9], motion:1.15, pause:.35 },
    { id:"flowing", slow:[3,4], medium:[5,7], fast:[10,14], motion:.9, pause:.08 },
    { id:"rhythmic", slow:[2,3], medium:[4,5], fast:[6,10], motion:1.5, pause:1 }
  ];
  const moods = {
    neutral:    { motion:1,    space:1,   energy:1,    drift:0 },
    melancholy: { motion:.8,   space:1.7, energy:.86,  drift:-2 },
    aggressive: { motion:1.55, space:.5,  energy:1.19, drift:-1 },
    romantic:   { motion:.72,  space:1.3, energy:.91,  drift:1 },
    energetic:  { motion:1.3,  space:.65, energy:1.1,  drift:2 }
  };
  // Each style votes for scale-compatible candidates. Offsets are relative
  // to the current chord root. Equal weights make blends order independent.
  const styles = {
    Rock:  { tones:[0, 7], motion:1.35, rests:.8, accents:[0, 4] },
    Blues: { tones:[3, 5, 6, 10], motion:.95, rests:1.55, accents:[2, 6] },
    Metal: { tones:[0, 1, 7], motion:1.65, rests:.35, accents:[0, 3, 4] },
    Pop: { tones:[0,4,7,9], motion:.79, rests:1.24, accents:[0,4,6] },
    Funk: { tones:[0,5,7,10], motion:1.08, rests:1.85, accents:[1,3,5,7] },
    Flamenco: { tones:[0,1,4,7], motion:1.18, rests:.87, accents:[0,3,6] },
    Folk: { tones:[0,2,5,7], motion:.87, rests:1.16, accents:[0,2,4] },
    Jazz:  { tones:[3, 4, 10, 11], motion:1.1, rests:1.15, accents:[1, 3, 5, 7] }
  };
  const genres = Object.freeze(Object.keys(styles));
  function blend(selected) {
    const active = genres.filter(name => selected.includes(name));
    const mean = (score, fallback) => active.length
      ? active.reduce((sum, name) => sum + score(styles[name]), 0) / active.length : fallback;
    return {
      // Extra preferences operate only on candidates that already passed
      // the scale and strong-beat rules.
      phrasing(interval, jump, tick, last) {
        return mean(style => {
          if (style===styles.Funk) return tick%2 && [0,7,10].includes(interval) ? 5 : 0;
          if (style===styles.Pop) return jump<=3 && [0,4,7].includes(interval) ? 3 : 0;
          if (style===styles.Flamenco) return jump===1 || last && !interval ? 4 : 0;
          if (style===styles.Folk) return [2,5,7].includes(interval) && jump<=5 ? 3 : 0;
          if (style===styles.Rock) return last && [0,7].includes(interval) ? 4 : 0;
          if (style===styles.Blues) return tick%2 && [3,6,10].includes(interval) ? 4 : 0;
          if (style===styles.Metal) return tick%2===0 && interval===0 ? 5 : 0;
          return tick%2 && jump>0 && jump<=2 ? 3 : 0;
        },0);
      },
      motion: mean(style => style.motion, 1),
      rests: mean(style => style.rests, 1),
      bonus: Array.from({length:12}, (_,i) => mean(style => style.tones.includes(i) ? 3 : 0, 0)),
      accents: Array.from({length:8}, (_,i) => mean(style => style.accents.includes(i) ? 1.22 : .93, 1))
    };
  }
  const validPitch = value => Number.isInteger(value) && value >= 0 && value < 12;
  function validate({ steps, scale, tuning, bars, seed, speed = "medium", genres: selected = [], mood = "neutral" }) {
    if (!Object.hasOwn(moods,mood)) throw new SoloError("mood");
    if (!["slow", "medium", "fast"].includes(speed)) throw new SoloError("speed");
    if (!Array.isArray(selected) || selected.some(id => !genres.includes(id))) throw new SoloError("genre");
    if (!Array.isArray(steps) || !steps.length) throw new SoloError("empty");
    if (![4, 6, 8, 10, 12].includes(bars) || steps.length > bars) throw new SoloError("length");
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
    // A bounded lead register on all six strings, frets 2–19. These are suggestions,
    // not an assertion that every transition suits every player's technique.
    tuning.forEach((open, index) => {
      for (let fret = 2; fret <= 19; fret++) if (scale.includes((open + fret) % 12)) result.push({ midi: open + fret, stringNumber: index + 1, fret });
    });
    return result;
  }
  // Sample distinct attacks on the beat grid, then fill the space between
  // attacks with sustain or silence. Response bars echo part of the call.
  function phraseRhythm(profile, speed, style, mood, rng, call, finalBar) {
    const unit = speed === "fast" ? 2 : 1;
    const size = 8 * unit;
    const [min,max] = profile[speed];
    const count = min + Math.floor(rng() * (max-min+1));
    const attacks = new Set();
    if (rng() > .23 || profile.id === "flowing") attacks.add(0);
    if (finalBar) attacks.add(size - unit * (1 + Math.floor(rng()*3)));
    const slots = Array.from({length:size}, (_,i) => {
      const beat = i / unit;
      const weight = Number.isInteger(beat) ? style.accents[beat] : .94;
      const echo = call?.some(e=>!e.rest && e.tick===beat) ? .38 : 0;
      const pulse = profile.id==="rhythmic" ? (beat%2 ? .24 : 0) : (beat%2 ? 0 : .19);
      return {i, score:rng()+echo+pulse+1.7*(weight-1)};
    }).sort((a,b)=>b.score-a.score);
    for (const {i} of slots) {
      if (attacks.size===count) break;
      attacks.add(i);
    }
    const onsets = [...attacks].sort((a,b)=>a-b);
    const plan = [];
    const push = (start,end,rest) => {
      if (end>start) plan.push({tick:start/unit,durationTicks:(end-start)/unit,rest});
    };
    push(0,onsets[0],true);
    let breathed = onsets[0]>0;
    onsets.forEach((start,i)=>{
      const end = onsets[i+1] ?? size;
      let cut = Math.min(end,start+4*unit);
      if (end-start>1 && (!finalBar || end<size) &&
          ((!breathed && profile.id==="rhythmic") || rng()<profile.pause*style.rests*mood.space*.6)) {
        cut = Math.min(cut,end-1);
      }
      push(start,cut,false);
      push(cut,end,true);
      breathed ||= cut<end;
    });
    return plan;
  }

  // Compare interval directions and rhythmic spacing, ignoring transposition.
  function fingerprint(variant) {
    const notes = variant.events.filter(e=>e.midi!==null);
    return notes.map((e,i)=>[e.tick-(notes[i-1]?.tick??0),e.durationTicks,
      Math.sign(e.midi-(notes[i-1]?.midi??e.midi))]);
  }
  function similarity(a,b) {
    let score = 0;
    for(let i=0;i<Math.min(a.length,b.length);i++) {
      if (a[i][0]===b[i][0]) score+=.35;
      if (a[i][1]===b[i][1]) score+=.25;
      if (a[i][2]===b[i][2]) score+=.4;
    }
    return score / Math.max(1,a.length,b.length);
  }
  // Match the six signed motion classes in training/guitarjam/train.py.
  function motionClass(delta) {
    const distance = Math.abs(delta);
    if (!distance || distance > 12) return null;
    return (delta > 0 ? 3 : 0) + (distance <= 2 ? 0 : distance <= 5 ? 1 : 2);
  }

  function generate(input) {
    const model = input.guitarJam
      ? (typeof module !== "undefined" ? require("./guitarjam-model.js") : GuitarJamModel)
      : null;
    validate(input);
    const { steps, scale, tuning, bars, seed } = input;
    const speed = input.speed ?? "medium";
    const style = blend(input.genres ?? []);
    const mood = moods[input.mood ?? "neutral"];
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
    function compose(profile, variantIndex, attempt) {
      const rng = random((seed + Math.imul(attempt, 2246822519) + Math.imul(variantIndex + 1, 2654435761)) >>> 0);
      const events = [];
      let previous = null, lastMotion = null;
      // Start phrases in different registers. A soft contour nudges later
      // notes across the neck without imposing any string quota.
      const startString = Math.floor(rng() * (profile.id==="rhythmic"?6:4));
      let hand = 3 + Math.floor(rng()*12);
      let anchor = tuning[startString] + hand + 2;
      let sameString = 0;
      let motif, call, opening, openingPlan;
      const direction = rng()<.5 ? -1 : 1;
      for (let bar = 0; bar < bars; bar++) {
        const step = steps[bar % steps.length];
        const answer = bar % 2 === 1;
        const finalBar = bar === bars-1;
        if (!answer) {
          motif = Array.from({length:3+Math.floor(rng()*4)},()=> (rng()<.5?-1:1)*(1+Math.floor(rng()*4)));
        }
        // Return to the opening gesture after contrasting material.
        const reprise = bars >= 6 && bar === bars-2;
        if (!bar) opening = motif;
        if (reprise) motif = opening;
        if (bar > 0) {
          hand = Math.max(2, Math.min(14, hand + Math.round(rng()*8-4)));
          const shift = (rng() < .5 ? -1 : 1) * (5 + rng() * 6);
          anchor = Math.max(tuning[5] + 6, Math.min(tuning[0] + 10, previous.midi + shift));
        }
        if (bars >= 6 && bar >= 2) {
          const lift = Math.sin(Math.PI * bar / bars) * 5;
          anchor = .65 * anchor + .35 * (tuning[2] + 7 + lift);
        }
        const common = step.pitchClasses.filter(pitch => scale.includes(pitch));
        const plan = reprise ? openingPlan : phraseRhythm(profile,speed,style,mood,rng,answer ? call : null,finalBar);
        if (!bar) openingPlan = plan;
        if (!answer) call = plan;
        const lastAttack = plan.filter(e=>!e.rest).at(-1);
        let attack = 0;
        plan.forEach(event => {
          const tick = bar * 8 + event.tick;
          if (event.rest) { lastMotion = null; events.push({ tick, durationTicks: event.durationTicks, midi: null, stringNumber: null, fret: null, bar }); return; }
          const cadence = finalBar && event===lastAttack;
          const strong = event.tick % 2 === 0;
          const fragment = motif[attack++ % motif.length];
          const gesture = (answer ? -fragment : fragment) * direction;
          const tension = !strong && !answer && event.tick>=4;
          let candidates = pool.filter(position => (!strong && !cadence) || common.includes(position.midi % 12));
          if (cadence) {
            const target = common.includes(step.root) ? step.root : common[0];
            candidates = candidates.filter(position => position.midi % 12 === target);
          }
          const desired = previous ? previous.midi + gesture * profile.motion * style.motion * mood.motion + mood.drift * .55 : anchor;
          const ranked = candidates.map(position => {
            const jump = previous ? Math.abs(position.midi - previous.midi) : 0;
            const travel = previous ? Math.abs(position.fret - previous.fret) * .45 + Math.abs(position.stringNumber - previous.stringNumber) * 1.1 : 0;
            const interval = (position.midi - step.root + 12) % 12;
            const repeat = previous?.stringNumber === position.stringNumber ? Math.min(6, sameString * 1.35) : 0;
            const contour = Math.abs(position.midi - anchor) * (event.tick === 0 ? .95 : .38);
            const reach = Math.max(0,Math.abs(position.fret-hand-2)-2)*2.2;
            const resolve = common.includes(position.midi%12) ? (tension ? 3 : answer && event===lastAttack ? -3 : 0) : 0;
            // A bounded log likelihood ratio keeps the scale, chord and
            // cadence constraints intact. Repeated notes get no model bonus.
            let bonus = 0;
            if (model && lastMotion !== null) {
              const next = motionClass(position.midi - previous.midi);
              if (next !== null) {
                const ratio = model.next[lastMotion][next] / model.base[next];
                bonus = Math.max(-2, Math.min(2, 1.5 * Math.log2(ratio)));
              }
            }
            const cost = Math.abs(position.midi - desired) - bonus + contour + repeat + reach + resolve - style.bonus[interval]
              - style.phrasing(interval,jump,event.tick,event===lastAttack)
              + travel + Math.max(0, jump - 5) * 2 + (jump === 0 ? 4 : 0) + rng() * 2.4;
            return { ...position, cost };
          }).sort((a, b) => a.cost - b.cost);
          const chosen = ranked[0];
          if (!chosen) throw new SoloError("register");
          events.push({ tick, durationTicks: event.durationTicks, midi: chosen.midi, stringNumber: chosen.stringNumber, fret: chosen.fret, bar });
          const accent = Number.isInteger(event.tick) ? style.accents[event.tick] : .9;
          events.at(-1).accent = accent * mood.energy * (.87 + rng()*.23);
          events.at(-1).delayMs = event.tick===0 ? 0 : Math.floor(rng()*12);
          sameString = previous?.stringNumber === chosen.stringNumber ? sameString + 1 : 1;
          if (previous && chosen.midi !== previous.midi) {
            lastMotion = motionClass(chosen.midi - previous.midi);
          }
          previous = chosen;
        });
      }
      return { id: profile.id, genres:genres.filter(id=>input.genres?.includes(id)), bars, totalTicks: bars * 8, events, backing: backing.map(step => ({ ...step, notes: step.notes.map(note => ({ ...note })) })) };
    }
    const history = [...(input.recent ?? []).slice(-36)];
    const variants = profiles.map((profile,index)=>{
      let best, lowest = Infinity;
      for(let attempt=0;attempt<5;attempt++) {
        const candidate = compose(profile,index,attempt);
        const signature = fingerprint(candidate);
        const score = Math.max(0,...history.map(old=>similarity(signature,old)));
        if (score<lowest) { best=candidate; lowest=score; }
        if (score<.76) break;
      }
      history.push(fingerprint(best));
      return best;
    });
    return { seed, bars, speed, guitarJam:Boolean(model), mood:input.mood ?? "neutral", genres: genres.filter(id => input.genres?.includes(id)), tuning: [...tuning], scale: [...scale], warnings, variants };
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
        const distance = [2, 1].find(n => event.fret - n >= 2 && scale.includes((event.midi - n) % 12));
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
  return Object.freeze({ generate, validate, SoloError, genres, techniques, articulate, fingerprint, similarity });
})();
if (typeof module !== "undefined" && module.exports) module.exports = SoloGenerator;
