"use strict";

// Each mono MP3 contains four-second notes in ascending MIDI order.
// The two electric instruments are separate amp recordings from FreePats.
const GuitarTones = (() => {
  const acoustic = [40,43,46,49,52,55,58,61,64,67,70,73,76,79,82];
  const electric = [36,40,41,45,48,50,52,55,59,61,64,67,71,72,74,77,80,82,85];
  const instruments = {
    acoustic: {tr:"Akustik", en:"Acoustic", sounds:["steel","nylon"]},
    electric: {tr:"Elektro", en:"Electric", sounds:["drive","dist"]},
    bass: {tr:"Bas gitar", en:"Bass guitar", sounds:["bass"]},
    synth: {tr:"Sentez", en:"Synth", sounds:["synth"]}
  };
  const instrumentFor = id => Object.keys(instruments).find(key => instruments[key].sounds.includes(id));
  const tones = {
    steel: {tr:"Metal telli", en:"Steel strings", roots:acoustic, size:"0.72"},
    nylon: {tr:"Naylon telli (Klasik)", en:"Nylon (Classical)", roots:acoustic, size:"0.72"},
    drive: {tr:"Overdrive", en:"Overdrive", roots:electric, size:"0.91"},
    dist: {tr:"Distortion", en:"Distortion", roots:electric, size:"0.91"},
    bass: {tr:"Bas gitar", en:"Bass guitar", roots:[28,29,30,31,32,33,34,35,36,37,38,39], octave:-1, size:"0.77"},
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

  function create({storage, ask, download, notify, page}) {
    const key = "chordnote.tone";
    const read = name => { try { return storage.getItem(name); } catch { return null; } };
    const write = (name,value) => { try { storage.setItem(name,value); } catch {} };
    const preference = page ? key + "." + page : key;
    const preferred = read(preference) ?? read(key);
    let current = Object.hasOwn(tones,preferred) ? preferred : "steel";
    const last = new Map([[instrumentFor(current),current]]);
    let userChoice = Object.hasOwn(tones,preferred);
    const banks = new Map();
    const allowed = new Set();
    let offlineBass = false;
    function select(id, persist = true) {
      if (!Object.hasOwn(tones,id)) throw new RangeError("tone");
      current = id;
      offlineBass = false;
      if (persist) {
        const family = instrumentFor(id);
        userChoice = true;
        last.set(family,id);
        write(preference,id);
        write(preference+"."+family,id);
      }
      notify("");
    }
    function chooseInstrument(family) {
      const {sounds} = instruments[family];
      const previous = last.get(family) ?? read(preference+"."+family);
      select(sounds.includes(previous) ? previous : sounds[0]);
    }
    // A cancelled bass download must not replace the four-string board mid-note.
    async function prepare(context, fallback, savedTone) {
      const id = savedTone ?? current, tone = tones[id];
      if (!tone.roots) return fallback;
      const offline = tone.octave ? (midi,rate)=>fallback(midi+12*tone.octave,rate) : fallback;
      if (id==="bass" && offlineBass) return offline;
      if (banks.has(id)) return banks.get(id);
      const permission = key + (id==="drive" ? ".pack2." : ".pack1.") + id;
      if (!allowed.has(id) && read(permission)!=="yes") {
        if (!ask(tone)) {
          if (id==="bass") offlineBass=true;
          else if (!savedTone) select("synth");
          notify("declined");
          return offline;
        }
        write(permission,"yes");
        allowed.add(id);
      }
      notify("loading");
      const loading = (async () => {
        const data = await download("./samples/" + id + ".mp3");
        const decoded = await context.decodeAudioData(data);
        const samples = sampler(decoded.getChannelData(0), decoded.sampleRate, tone.roots);
        // Keep saved frets and solo events in guitar coordinates, including the studio's raw path.
        const raw = (midi,rate) => samples(midi + 12 * (tone.octave ?? 0),rate);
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
        if (savedTone || current === id) { if (!savedTone && id!=="bass") select("synth"); notify("failed"); }
        return offline;
      }
    }
    return {select, chooseInstrument, prepare, selected:()=>current, hasPreference:()=>userChoice};
  }

  function bind(picker, status, stop, compact = false) {
    const family = document.getElementById("guitar-type");
    for (const key of Object.keys(instruments)) family.add(new Option("",key));
    let message = "", previous;
    const tr = () => document.documentElement.lang === "tr";
    const copy = {
      loading:["Gitar kayıtları yükleniyor…","Loading guitar recordings…"],
      failed:["Kayıtlar yüklenemedi. Sentez sesi kullanılıyor.","Could not load samples. Using synth audio."],
      declined:["İndirme iptal edildi. Sentez sesi kullanılıyor.","Download cancelled. Using synth audio."]
    };
    function update() {
      const id = bank.selected(), key = instrumentFor(id), lang = tr() ? "tr" : "en";
      for (const option of family.options) option.textContent = instruments[option.value][lang];
      family.value = key;
      const sounds = instruments[key].sounds;
      if (picker.options[0]?.value !== sounds[0]) {
        picker.replaceChildren(...sounds.map(sound=>new Option("",sound)));
      }
      for (const option of picker.options) {
        const sound = option.value;
        let label = tones[sound][lang];
        if (sound==="bass") label = tr() ? "Standart" : "Standard";
        if (sound==="synth") label = tr() ? "Çevrimdışı" : "Offline";
        if (compact && sound==="nylon") label = tr() ? "Naylon telli" : "Nylon";
        option.textContent = label;
      }
      picker.value = id;
      picker.disabled = sounds.length===1;
      if (previous!==id) {
        previous=id;
        picker.dispatchEvent(new Event("tonechange"));
      }
      status.textContent = message ? copy[message][tr()?0:1] : "";
    }
    const bank = create({
      page:picker.dataset.instrumentPage,
      storage:{getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)},
      ask:tone=>window.confirm(tr()
        ? tone.tr+" kayıtları indirilsin mi? ("+tone.size.replace(".",",")+" MB)\nİptal edersen sentez sesiyle devam edebilirsin."
        : "Download "+tone.en+" samples ("+tone.size+" MB)?\nCancel to use the synth instead."),
      download:async url=>{
        const response = await fetch(url, {cache:"force-cache"});
        if (!response.ok) throw new Error("samples");
        return response.arrayBuffer();
      },
      notify:value=>{message=value;update();}
    });
    family.addEventListener("change",()=>{stop();bank.chooseInstrument(family.value);});
    picker.addEventListener("change",()=>{stop();bank.select(picker.value);});
    update();
    return {update, prepare:bank.prepare, hasPreference:bank.hasPreference, restore:id=>bank.select(id,false)};
  }
  return {create, sampler, bind, tones, instruments, instrumentFor};
})();
if (typeof module !== "undefined" && module.exports) module.exports = GuitarTones;
