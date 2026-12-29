"use strict";

// Mix the generated timeline locally, then play one AudioBuffer. Note timing
// follows the audio clock; UI timers cannot shift or duplicate musical events.
const SoloAudio = (() => {
  const secondsPerTick = bpm => {
    if (!Number.isInteger(bpm) || bpm < 40 || bpm > 200) throw new RangeError("tempo");
    return 30 / bpm;
  };
  // Read the target pluck at a changing speed. Integrating pitch ratios keeps
  // waveform phase continuous through slides, bends and finger vibrato.
  function mixGesture(samples, offset, source, length, rate, note) {
    const id = note.technique;
    const legato = ["hammer", "pull", "slide"].includes(id);
    const gain = note.gain * ({ hammer: .83, pull: .72, slide: .88, mute: .8 }[id] ?? 1);
    const attack = rate * (id === "pull" ? .009 : legato ? .016 : .003);
    const release = Math.min(rate * .025, length / 3);
    const glide = Math.min(length * .55, rate * (id === "bend" ? .21 : .105));
    let cursor = legato ? rate * .032 : 0;
    let filtered = 0;
    for (let i = 0; i < length && cursor < source.length - 1; i++) {
      const j = Math.floor(cursor);
      let value = source[j] + (source[j + 1] - source[j]) * (cursor - j);
      let semitones = 0;
      if ((id === "slide" || id === "bend") && i < glide) {
        const t = i / glide;
        semitones = (note.fromFret - note.fret) * (1 - t*t*(3 - 2*t));
      } else if (id === "vibrato") {
        const seconds = i / rate;
        semitones = .24 * Math.min(1, seconds * 8) * Math.sin(2 * Math.PI * 5.6 * seconds);
      } else if (id === "mute") {
        filtered += .32 * (value - filtered);
        value = filtered * Math.exp(-24 * i / rate);
      }
      samples[offset + i] += value * gain * Math.min(1, i / attack, (length - i - 1) / release);
      cursor += 2 ** (semitones / 12);
    }
  }
  async function render(variant, { bpm, backing = true, sampleRate = 22050, synthesize, cancelled = () => false, yieldTask = () => new Promise(resolve => setTimeout(resolve, 0)) }) {
    const tickSeconds = secondsPerTick(bpm);
    if (!variant || ![32, 48, 64, 80, 96].includes(variant.totalTicks) || !Array.isArray(variant.events) || !Array.isArray(variant.backing) || !Number.isInteger(sampleRate) || sampleRate < 8000 || sampleRate > 48000) throw new RangeError("timeline");
    if (synthesize?.studioTone) {
      const studio = typeof module !== "undefined" ? require("./studio-audio.js") : StudioAudio;
      return studio.render(variant,{bpm,backing,synthesize,cancelled,yieldTask});
    }
    const duration = variant.totalTicks * tickSeconds;
    const notes = [];
    variant.events.forEach((event, index) => {
      if (event.midi === null) return;
      const connected = ["hammer", "pull", "slide"].includes(variant.events[index + 1]?.technique);
      const delay = (event.delayMs ?? 0) / 1000;
      const full = event.durationTicks * tickSeconds - delay;
      const gate = event.technique === "mute" ? Math.min(.17, full * .68) : connected ? full + .018 : full * .92;
      notes.push({ ...event, start: event.tick * tickSeconds + delay, gate, gain: .4 * (event.accent ?? 1) });
    });
    if (backing) variant.backing.forEach(step => [...step.notes].sort((a,b) => a.midi - b.midi).forEach((note, index) => notes.push({ midi: note.midi, start: step.tick * tickSeconds + index * .018, gate: step.durationTicks * tickSeconds - index * .018, gain: .13 / Math.sqrt(step.notes.length) })));
    const samples = new Float32Array(Math.ceil((duration + .08) * sampleRate));
    const cache = new Map();
    for (let index = 0; index < notes.length; index++) {
      if (cancelled()) return null;
      const note = notes[index];
      if (!Number.isInteger(note.midi) || note.midi < 0 || note.midi > 127 || note.start < 0 || !Number.isFinite(note.start) || note.gate <= 0 || !Number.isFinite(note.gate) || note.start + note.gate > duration + .01) throw new RangeError("note");
      if (!cache.has(note.midi)) {
        cache.set(note.midi, synthesize(note.midi, sampleRate));
        await yieldTask();
        if (cancelled()) return null;
      }
      const source = cache.get(note.midi), offset = Math.round(note.start * sampleRate);
      const length = Math.min(source.length, Math.ceil(note.gate * sampleRate), samples.length - offset);
      const release = Math.min(Math.round(sampleRate * .025), length);
      if (note.technique) mixGesture(samples, offset, source, length, sampleRate, note);
      else for (let frame = 0; frame < length; frame++) samples[offset + frame] += source[frame] * note.gain * Math.min(1, (length - 1 - frame) / release);
      if (index % 12 === 0) await yieldTask();
    }
    if (cancelled()) return null;
    let peak = 0;
    for (const value of samples) peak = Math.max(peak, Math.abs(value));
    if (peak > .85) for (let index = 0; index < samples.length; index++) samples[index] *= .85 / peak;
    return { samples, duration, sampleRate };
  }
  function createPlayer({ prepare, instrument = GuitarAudio, createContext = () => {
    const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Context) throw new Error("unsupported");
    return new Context({ latencyHint: "interactive" });
  }, onState = () => {}, schedule = (fn, delay) => setTimeout(fn, delay), cancel = id => clearTimeout(id), renderer = render } = {}) {
    let context = null, gain = null, source = null, timer = null, token = 0;
    let volume = .5, muted = false;
    let view = { state: "idle", variantId: null, tick: -1, error: null };
    const active = () => ["preparing", "playing"].includes(view.state);
    const update = value => { view = { ...view, ...value }; onState({ ...view }); };
    function stop(state = "stopped") {
      token++;
      if (timer !== null) cancel(timer);
      timer = null;
      const old = source; source = null;
      if (old) { old.onended = null; old.stop(); old.disconnect(); }
      update({ state, tick: -1, error: null });
    }
    function setVolume(value) {
      if (!Number.isFinite(value) || value < 0 || value > 1) throw new RangeError("volume");
      volume = value;
      if (gain) gain.gain.setTargetAtTime(muted ? 0 : volume ** 1.4, context.currentTime, .01);
      if (!volume && active()) stop();
    }
    function setMuted(value) { muted = Boolean(value); if (gain) gain.gain.setTargetAtTime(muted ? 0 : volume ** 1.4, context.currentTime, .01); if (muted && active()) stop(); }
    async function play(variant, bpm, backing) {
      secondsPerTick(bpm);
      stop("idle");
      if (muted || !volume) return false;
      const request = token;
      update({ state: "preparing", variantId: variant.id, error: null });
      try {
        if (!context || context.state === "closed") {
          context = createContext(); gain = context.createGain();
          gain.gain.value = volume ** 1.4; gain.connect(context.destination);
        }
        // Resume immediately in the Play gesture, before asynchronous rendering.
        if (context.state !== "running") await context.resume();
        if (request !== token) return false;
        if (context.state !== "running") throw new Error("blocked");
        const synthesize = prepare ? await prepare(context, instrument.synthesize) : instrument.synthesize;
        if (request !== token) return false;
        const audio = await renderer(variant, { bpm, backing, synthesize, cancelled: () => request !== token });
        if (request !== token || !audio) return false;
        const buffer = context.createBuffer(audio.right ? 2 : 1, audio.samples.length, audio.sampleRate);
        if (audio.right) buffer.getChannelData(1).set(audio.right);
        buffer.getChannelData(0).set(audio.samples);
        const voice = context.createBufferSource(); voice.buffer = buffer; voice.connect(gain); source = voice;
        const origin = context.currentTime + .03;
        voice.onended = () => { if (request === token) stop("complete"); };
        voice.start(origin);
        update({ state: "playing", tick: 0 });
        function follow() {
          if (request !== token) return;
          update({ tick: Math.min(variant.totalTicks - 1, Math.max(0, (context.currentTime - origin) / secondsPerTick(bpm))) });
          timer = schedule(follow, 60);
        }
        timer = schedule(follow, 60);
        return true;
      } catch (error) {
        if (request === token) { stop("error"); update({ error: error.message === "unsupported" ? "unsupported" : "blocked" }); }
        return false;
      }
    }
    function dispose() { stop("idle"); const old = context; context = gain = null; if (old && old.state !== "closed") old.close().catch(() => {}); }
    return Object.freeze({ play, stop, setVolume, setMuted, dispose, active, status: () => ({ ...view }) });
  }
  return Object.freeze({ render, createPlayer, secondsPerTick });
})();
if (typeof module !== "undefined" && module.exports) module.exports = SoloAudio;
