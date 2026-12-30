"use strict";

// Each mono MP3 contains four-second notes in ascending MIDI order.
// The two electric instruments are separate amp recordings from FreePats.
const GuitarTones = (() => {
  const acoustic = [40,43,46,49,52,55,58,61,64,67,70,73,76,79,82];
  const electric = [36,40,41,45,48,50,52,55,59,61,64,67,71,72,74,77,80,82,85];
  const tones = {
    steel: {tr:"Akustik", en:"Acoustic", roots:acoustic, size:"0.72"},
    nylon: {tr:"Klasik", en:"Classical", roots:acoustic, size:"0.72"},
    drive: {tr:"Elektro · Overdrive", en:"Electric · Overdrive", roots:electric, size:"0.91"},
    dist: {tr:"Elektro · Distortion", en:"Electric · Distortion", roots:electric, size:"0.91"},
    synth: {tr:"Sentez · çevrimdışı", en:"Synth · offline"}
  };

  function sampler(data, sourceRate, roots) {
    const frames = sourceRate * 4;
    if (data.length < frames * roots.length - sourceRate * .05) throw new Error("Incomplete sample bank");
    return (midi, rate) => {
      const root = roots.reduce((a,b) => Math.abs(midi-b) < Math.abs(midi-a) ? b : a);
      const offset = roots.indexOf(root) * frames;
      const ratio = sourceRate / rate * 2 ** ((midi - root) / 12);
      const end = Math.min(frames, data.length - offset) - 1;
      const result = new Float32Array(Math.floor(end / ratio));
      for (let i = 0; i < result.length; i++) {
        const cursor = i * ratio;
        const j = Math.floor(cursor);
        const value = data[offset+j] + (cursor-j) * (data[offset+j+1] - data[offset+j]);
        result[i] = value * Math.min(1, i / (rate*.001), (result.length-1-i) / (rate*.04));
      }
      return result;
    };
  }

  function create({storage, ask, download, notify}) {
    const key = "chordnote.tone";
    const read = name => { try { return storage.getItem(name); } catch { return null; } };
    const write = (name,value) => { try { storage.setItem(name,value); } catch {} };
    const preferred = read(key);
    let current = Object.hasOwn(tones,preferred) ? preferred : "steel";
    const banks = new Map();
    const allowed = new Set();
    function select(id, persist = true) {
      if (!Object.hasOwn(tones,id)) throw new RangeError("tone");
      current = id;
      if (persist) write(key,id);
      notify("");
    }
    async function prepare(context, fallback, savedTone) {
      const id = savedTone ?? current, tone = tones[id];
      if (!tone.roots) return fallback;
      if (banks.has(id)) return banks.get(id);
      const permission = key + (id==="drive" ? ".pack2." : ".pack1.") + id;
      if (!allowed.has(id) && read(permission)!=="yes") {
        if (!ask(tone)) {
          if (!savedTone) select("synth");
          notify("declined");
          return fallback;
        }
        write(permission,"yes");
        allowed.add(id);
      }
      notify("loading");
      const loading = (async () => {
        const data = await download("./samples/" + id + ".mp3");
        const decoded = await context.decodeAudioData(data);
        const raw = sampler(decoded.getChannelData(0), decoded.sampleRate, tone.roots);
        // Both the fretboard and studio use the same cabinet roll-off.
        function play(midi, rate) {
          const wave = raw(midi, rate);
          if (id !== "drive") return wave;
          const cutoff = 1 - Math.exp(-2 * Math.PI * 3700 / rate);
          let low = 0, cabinet = 0;
          for (let i = 0; i < wave.length; i++) {
            low += cutoff * (wave[i] - low);
            cabinet += cutoff * (low - cabinet);
            wave[i] = cabinet;
          }
          return wave;
        }
        return Object.assign(play,{studioTone:id,raw});
      })();
      banks.set(id,loading);
      try {
        const render = await loading;
        if (savedTone || current === id) notify("");
        return render;
      } catch {
        banks.delete(id);
        if (savedTone || current === id) { if (!savedTone) select("synth"); notify("failed"); }
        return fallback;
      }
    }
    return {select, prepare, selected:()=>current};
  }

  function bind(picker, status, stop, compact = false) {
    let message = "";
    const tr = () => document.documentElement.lang === "tr";
    const copy = {
      loading:["Gitar kayıtları yükleniyor…","Loading guitar recordings…"],
      failed:["Kayıtlar yüklenemedi. Sentez sesi kullanılıyor.","Could not load samples. Using synth audio."],
      declined:["İndirme iptal edildi. Sentez sesi seçildi.","Download cancelled. Synth selected."]
    };
    function update() {
      picker.value = bank.selected();
      for (const option of picker.options) {
        const label = tones[option.value][tr()?"tr":"en"];
        option.textContent = compact ? (option.value==="synth" ? label.split(" · ")[0] : label.split(" · ").at(-1)) : label;
      }
      status.textContent = message ? copy[message][tr()?0:1] : "";
    }
    const bank = create({
      storage:{getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)},
      ask:tone=>window.confirm(tr()
        ? tone.tr+" gitar kayıtları indirilsin mi? ("+tone.size.replace(".",",")+" MB)\nİptal edersen sentez sesiyle devam edebilirsin."
        : "Download "+tone.en+" guitar samples ("+tone.size+" MB)?\nCancel to use the synth instead."),
      download:async url=>{
        const response = await fetch(url, {cache:"force-cache"});
        if (!response.ok) throw new Error("samples");
        return response.arrayBuffer();
      },
      notify:value=>{message=value;update();}
    });
    for (const id of Object.keys(tones)) picker.add(new Option("",id));
    picker.addEventListener("change",()=>{stop();bank.select(picker.value);});
    update();
    return {update, prepare:bank.prepare, restore:id=>bank.select(id,false)};
  }
  return {create, sampler, bind, tones};
})();
if (typeof module !== "undefined" && module.exports) module.exports = GuitarTones;
