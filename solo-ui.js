"use strict";

const SoloWorkspace = (() => {
  const copy = {
    tr: {
      fileType:"İndirme biçimi", mix:"Tam kayıt · WAV", lead:"Solo · WAV", backingFile:"Eşlik · WAV", tabFile:"Gitar TAB · TXT",
      download:"İndir", sampleRequired:"WAV için kayıtlı bir gitar tonu seç ve indirmeye izin ver.", fileError:"Dosya hazırlanamadı.",
      personal:"Tercih modelini kullan", importProfile:"Profil yükle",
      privateHint:"Deneysel model hazır. İstersen kendi profilini yükleyebilirsin. Puanların bu tarayıcıda kalır.",
      builtIn:"Yerleşik", custom:"Kişisel", profileReady:n=>n+" puanla eğitildi · 18 adaydan 3 solo seçer. Yeni puanlar için yeniden eğitim gerekir.",
      profileAdded:n=>n+" yeni değerlendirme eklendi.", profileError:"Profil yüklenemedi. Dosyayı ve tarayıcı depolama iznini kontrol et.",
      mood:"Duygu", neutral:"Dengeli", melancholy:"Melankolik", aggressive:"Agresif", romantic:"Romantik", energetic:"Enerjik",
      like:"Beğendim", dislike:"Beğenmedim", stars:n=>n+" yıldız", rate:"Soloyu değerlendir",
      exportData:"JSON indir", ratings:n=>n+" / 2.000 değerlendirme", goal:n=>"Bu tarayıcıda yıldız verilen solo: "+n+" · İlk hedef 150",
      insights:"Müzikal özellikler", metrics:["Nota / ölçü","Ritim entropisi","Melodik entropi","Motif tekrarı","Teknik kullanımı","Akor seslerinde geçen süre"],
      explain:"Entropi, nota başlangıçları arasındaki sürelerin ve melodik aralıkların çeşitliliğini bit cinsinden ölçer. Yüksek değer daha fazla çeşitlilik gösterir.", local:"Puanladığın soloların notaları ve ayarları bu tarayıcıda kalır. Seçimini kaldırmak için tekrar tıkla.",
      ratingError:"Değerlendirmelere erişilemedi. Tarayıcı depolama alanını kontrol et.", full:"2.000 değerlendirmeye ulaştın. Mevcut verilerini JSON olarak indirebilirsin.",
      genres: "Müzik türü", genreHint: "Birden fazla tür seçebilirsin. Boş bırakırsan tür kısıtlaması olmaz.",
      speed: "Solo hızı", slow: "Yavaş", medium: "Orta", fast: "Hızlı",
      speedHint: "Nota sıklığını değiştirir. Eşliğin temposu aynı kalır.",
      fastGrid: "Her sütun çeyrek vuruş.", normalGrid: "Her sütun yarım vuruş.",
      techniques: "Çalım teknikleri", techniqueHint: "Seçtiğin teknikler uygun notalara uygulanır. Tercih modeli açıksa seçimler sıralamayı etkileyebilir.",
      techniqueNames: {hammer:"Hammer-on", pull:"Pull-off", slide:"Slide", bend:"Bend", vibrato:"Vibrato", mute:"Palm mute"},
      techniqueHelp: {hammer:"Aynı telde üst perdeye parmağınla vur.", pull:"Parmağını çekerek alt perdeyi duyur.", slide:"Aynı telde hedef perdeye kay.", bend:"İlk perdedeki teli ikinci perdenin sesine kadar bük.", vibrato:"Notayı tutarken teli hafifçe titreştir.", mute:"Avuç kenarını köprüye yaslayarak sesi kısalt."},
      plain: "Düz çalım",
      eyebrow: "DİZİNDEN YENİ CÜMLELERE", title: "Solo atölyesi", prototype: "v0.8.0", intro: "Akor dizinden üç farklı solo üret. Gamı seç, dinle ve TAB üzerinden çalış.",
      root: "Gamın toniği", scale: "Gam / mod", bars: "Uzunluk", tempo: "Tempo (BPM)", barOption: n=>`${n} ölçü`, jam: "GuitarJam modelini kullan", jamHint: "Gerçek doğaçlamalardan öğrenilen aralıklarla melodiyi yönlendir. Aynı fikri karşılaştırmak için açıp kapat.", backing: "Akor eşliğiyle dinle", generate: "Üç solo üret", again: "Yeni alternatifler üret", stop: "Soloyu durdur", mute: "Sesi kapat", unmute: "Sesi aç",
      hint: "4/4 · Her akor 1 ölçü. Kısa dizi baştan tekrarlanır. Solo, seçili gitar akordunda 2–19. perdeleri kullanır. Tempo ve ses düzeyi gitar çalışma alanıyla ortaktır.",
      empty: "Gitar çalışma alanında bir dizi oluştur veya bu sayfadan kaydedilmiş bir dizi seç.", ready: "Gamını ve uzunluğu seçip üç alternatif üretebilirsin.", changed: "Dizi, akort veya solo ayarları değişti. Güncel girişlerle yeniden üret.",
      melodic: "Melodik", flowing: "Akıcı", rhythmic: "Ritmik", melodicHint: "Daha uzun notalar ve sakin hareketler.", flowingHint: "Daha sık notalar ve küçük melodik hareketler.", rhythmicHint: "Kısa cümleler, suslar ve değişen süreler.",
      saveSolo: "Soloyu kaydet", play: "Dinle", tab: "Gitar TAB", legend: "Sayı = perde, r = sus, çizgi = yeni nota yok. Notalar bir sonraki olaya kadar kendi süreleriyle çalar. İlk satır 1. tel; yanındaki adlar açık tel sesleridir.",
      note: "Nota", rest: "Sus", beat: "Vuruş", duration: n=>`${n} vuruş`, barLabel: (n,name)=>`${n}. ölçü · ${name}`, summary: (n,bpm,tuning)=>`${n} ölçü · ${bpm} BPM · ${tuning}`, noteCount: n=>`${n} nota`,
      generated: "Üç alternatif hazır. Beğendiğin soloyu kaydet. Kaydedilmeyenler sayfa yenilendiğinde silinir.",
      warnings: names=>`Gamın dışında akor sesleri var: ${names}. Solo seçilen gamda kalır; güçlü vuruşlarda ortak sesleri hedefler.`,
      preparing: "Solo sesi hazırlanıyor…", playing: (name,n,total)=>`Çalınıyor: ${name} · ${n} / ${total}. ölçü`, complete: "Solo tamamlandı.", stopped: "Solo durduruldu.", muted: "Ses kapalı. Dinlemek için sesi aç.", zero: "Ses düzeyi sıfır. Ses ayarını yükselt.",
      errors: { empty:"Önce diziye en az bir akor ekle.", length:"Seçilen ölçü sayısı en az akor sayısı kadar olmalı. Solo atölyesi en fazla 12 akor kullanır; daha uzun diziyi kısalt.", overlap:"En az bir akorun seçilen gamla ortak sesi yok. Başka bir gam seç.", register:"Seçilen gam ve akort için bu perde aralığında uygun nota bulunamadı.", tempo:"Tempo 40–200 arasında bir tam sayı olmalı.", blocked:"Ses başlatılamadı. Yeniden Dinle düğmesine basıp tarayıcının ses iznini kontrol et.", unsupported:"Bu tarayıcı ses çalmayı desteklemiyor.", generic:"Solo oluşturulamadı. Gamı ve diziyi kontrol et." }
    },
    en: {
      fileType:"Download format", mix:"Full mix · WAV", lead:"Lead · WAV", backingFile:"Backing · WAV", tabFile:"Guitar TAB · TXT",
      download:"Download", sampleRequired:"Select a sampled guitar and allow the download for WAV export.", fileError:"Could not prepare the file.",
      personal:"Use preference model", importProfile:"Load profile",
      privateHint:"The experimental model is built in. Optionally load your own profile. Ratings stay in this browser.",
      builtIn:"Built-in", custom:"Personal", profileReady:n=>"Trained on "+n+" ratings · Picks 3 of 18 solos. New ratings require retraining.",
      profileAdded:n=>n+" new ratings added.", profileError:"Could not load profile. Check the file and browser storage permissions.",
      mood:"Mood", neutral:"Balanced", melancholy:"Melancholic", aggressive:"Aggressive", romantic:"Romantic", energetic:"Energetic",
      like:"Like", dislike:"Dislike", stars:n=>n+" stars", rate:"Rate this solo",
      exportData:"Download JSON", ratings:n=>n+" / 2,000 ratings", goal:n=>"Starred in this browser: "+n+" · First goal 150",
      insights:"Musical features", metrics:["Notes / bar","Rhythm entropy","Melodic entropy","Motif repetition","Technique use","Time on chord tones"],
      explain:"Entropy measures the diversity of onset spacing and melodic intervals in bits. Higher values indicate greater variety.", local:"Notes and settings of rated solos stay in this browser. Click a selection again to remove it.",
      ratingError:"Could not access ratings. Check browser storage.", full:"The 2,000-rating limit has been reached. Download your existing data as JSON.",
      genres: "Genre", genreHint: "Mix multiple genres or leave all unchecked for a free style.",
      speed: "Solo speed", slow: "Slow", medium: "Medium", fast: "Fast",
      speedHint: "Changes note density while the backing tempo stays the same.",
      fastGrid: "Each column is a quarter beat.", normalGrid: "Each column is half a beat.",
      techniques: "Playing techniques", techniqueHint: "Techniques apply to suitable notes. The preference model may change the ranking when techniques change.",
      techniqueNames: {hammer:"Hammer-on", pull:"Pull-off", slide:"Slide", bend:"Bend", vibrato:"Vibrato", mute:"Palm mute"},
      techniqueHelp: {hammer:"Tap a higher fret on the same string.", pull:"Pull off to a lower fret on the same string.", slide:"Glide along the string to the target fret.", bend:"Bend the first fret to the pitch of the second.", vibrato:"Gently vary the pitch of a held note.", mute:"Rest your palm near the bridge to shorten the note."},
      plain: "Plain picking",
      eyebrow: "FROM CHORDS TO PHRASES", title: "Solo workshop", prototype: "v0.8.0", intro: "Generate three solo ideas from your current chord sequence. Choose a scale, listen, and practise with guitar TAB.",
      root: "Scale tonic", scale: "Scale / mode", bars: "Length", tempo: "Tempo (BPM)", barOption: n=>`${n} bars`, jam: "Use the GuitarJam model", jamHint: "Guide pitch changes with intervals learned from improvisations. Toggle to compare the same idea.", backing: "Listen with chord backing", generate: "Generate three solos", again: "Generate new alternatives", stop: "Stop solo", mute: "Mute", unmute: "Unmute",
      hint: "4/4 · One chord per bar. Short sequences repeat. The solo uses frets 2–19 in the selected guitar tuning. Tempo and volume are shared with the guitar workspace.",
      empty: "Build a sequence in the guitar workspace, or select a saved sequence on this page.", ready: "Choose a scale and length, then generate three alternatives.", changed: "The sequence, tuning, or solo settings changed. Generate again with the current inputs.",
      melodic: "Melodic", flowing: "Flowing", rhythmic: "Rhythmic", melodicHint: "Longer notes and calmer movement.", flowingHint: "More notes and small melodic movements.", rhythmicHint: "Short phrases, rests, and varied durations.",
      saveSolo: "Save solo", play: "Listen", tab: "Guitar TAB", legend: "Number = fret, r = rest, dash = no new note. Notes follow their event durations until the next event. String 1 is the top row; labels show open-string pitches.",
      note: "Note", rest: "Rest", beat: "Beat", duration: n=>`${n} beats`, barLabel: (n,name)=>`Bar ${n} · ${name}`, summary: (n,bpm,tuning)=>`${n} bars · ${bpm} BPM · ${tuning}`, noteCount: n=>`${n} notes`,
      generated: "Three ideas are ready. Save your favourites before reloading.",
      warnings: names=>`Some chord tones are outside the scale: ${names}. The solo stays in the chosen scale and targets shared tones on strong beats.`,
      preparing: "Preparing solo audio…", playing: (name,n,total)=>`Playing: ${name} · bar ${n} / ${total}`, complete: "Solo complete.", stopped: "Solo stopped.", muted: "Sound is muted. Unmute to listen.", zero: "Volume is zero. Raise the volume in the audio controls.",
      errors: { empty:"Add at least one chord to the sequence first.", length:"Choose at least as many bars as there are chords. Solo Workshop supports up to 12 chords; shorten a longer sequence.", overlap:"At least one chord has no shared tones with this scale. Choose another scale.", register:"No suitable notes were found in this fret range for the selected scale and tuning.", tempo:"Tempo must be an integer from 40 to 200.", blocked:"Could not start sound. Press Listen again and check the browser's audio permission.", unsupported:"Audio playback is unavailable in this browser.", generic:"Could not generate solos. Check the scale and sequence." }
    }
  };
  function create({ host, prepare, getSnapshot, beforePlay, onTempo, onMute, onSave, saved, onPlayback = () => {} }) {
    host.innerHTML = `<div class="result-heading"><div><p class="eyebrow" data-solo-copy="eyebrow"></p><h2 id="solo-title" data-solo-copy="title"></h2></div><span class="quiet-tag" data-solo-copy="prototype"></span></div>
      <p class="solo-intro" data-solo-copy="intro"></p>
      <div class="solo-controls"><label><span data-solo-copy="root"></span><select id="solo-root"></select></label><label><span data-solo-copy="scale"></span><select id="solo-scale"></select></label><label><span data-solo-copy="bars"></span><select id="solo-bars"><option value="4">4</option><option value="6">6</option><option value="8">8</option><option value="10">10</option><option value="12">12</option></select></label><label><span data-solo-copy="tempo"></span><input id="solo-tempo" type="number" min="40" max="200" step="1" value="90" inputmode="numeric"></label></div>
      <div class="solo-style">
        <fieldset><legend data-solo-copy="genres"></legend>
          <div id="solo-genres" class="style-choices"></div>
          <p data-solo-copy="genreHint"></p>
        </fieldset>
        <fieldset><legend data-solo-copy="speed"></legend>
          <div id="solo-speed" class="style-choices">
            <label><input type="radio" name="solo-speed" value="slow" ><span data-solo-copy="slow"></span></label>
            <label><input type="radio" name="solo-speed" value="medium" checked><span data-solo-copy="medium"></span></label>
            <label><input type="radio" name="solo-speed" value="fast" ><span data-solo-copy="fast"></span></label>
          </div>
          <p data-solo-copy="speedHint"></p>
        </fieldset>
      </div>
      <fieldset class="solo-mood"><legend data-solo-copy="mood"></legend>
        <div id="solo-mood" class="style-choices">
          <label><input type="radio" name="mood" value="neutral" checked><span data-solo-copy="neutral"></span></label>
          <label><input type="radio" name="mood" value="melancholy"><span data-solo-copy="melancholy"></span></label>
          <label><input type="radio" name="mood" value="aggressive"><span data-solo-copy="aggressive"></span></label>
          <label><input type="radio" name="mood" value="romantic"><span data-solo-copy="romantic"></span></label>
          <label><input type="radio" name="mood" value="energetic"><span data-solo-copy="energetic"></span></label>
        </div>
      </fieldset>
      <fieldset class="solo-techniques"><legend data-solo-copy="techniques"></legend>
        <div class="gesture-options"></div><p data-solo-copy="techniqueHint"></p>
      </fieldset>
      <div class="solo-techniques">
        <label class="checkbox-label"><input type="checkbox" id="solo-jam"><span data-solo-copy="jam"></span></label>
        <p class="solo-hint" data-solo-copy="jamHint"></p>
      </div>
      <div class="solo-techniques">
        <label class="checkbox-label"><input type="checkbox" id="solo-personal" disabled><span data-solo-copy="personal"></span></label>
        <p class="solo-hint" data-solo-copy="privateHint"></p>
        <button type="button" id="profile-load" class="button button-secondary" data-solo-copy="importProfile"></button>
        <input hidden type="file" id="profile-file" accept=".json,application/json">
        <p class="solo-hint" id="profile-status" role="status"></p>
      </div>
      <div class="solo-actions"><button id="solo-generate" class="button button-primary" type="button"></button><button id="solo-stop" class="button button-secondary" type="button" disabled data-solo-copy="stop"></button><button id="solo-mute" class="button button-quiet" type="button" aria-pressed="false"></button><label class="checkbox-label"><input type="checkbox" id="solo-backing" checked><span data-solo-copy="backing"></span></label></div>
      <p class="solo-hint" data-solo-copy="hint"></p><p class="solo-source" id="solo-source"></p><p class="solo-warning" id="solo-warning" hidden></p><p id="solo-message" class="solo-message" role="status" aria-live="polite"></p><p id="solo-play-status" class="solo-play-status" role="status" aria-live="polite"></p><div class="rating-export"><div><strong id="rating-count"></strong><label class="rating-goal"><span id="rating-target"></span><progress max="150" value="0"></progress></label><p data-solo-copy="local"></p></div>
        <button class="button button-secondary" type="button" id="rating-download" disabled data-solo-copy="exportData"></button>
        <p role="status" id="rating-error"></p>
      </div><div id="solo-results" class="solo-results"></div>`;
    const ui = Object.fromEntries(["root","scale","bars","tempo","generate","stop","mute","backing","source","warning","message","play-status","results"].map(id => [id, host.querySelector(`#solo-${id}`)]));
    let snapshot = getSnapshot(), signature = null, results = null, captured = null, manualScale = false, manualBars = false, language = null, accidental = null, lastBpm = null;
    let message = "ready", error = null, expanded = new Set(["melodic"]), lastSeed = null;
    const text = (key,...args) => typeof copy[snapshot.language][key] === "function" ? copy[snapshot.language][key](...args) : copy[snapshot.language][key];
    const node = (tag, className, value) => { const el = document.createElement(tag); if(className)el.className=className; if(value!==undefined)el.textContent=value; return el; };
    const symbols = { hammer:"h", pull:"p", slide:"/ \\", bend:"b", vibrato:"~", mute:"PM" };
    const jamPicker = host.querySelector("#solo-jam");
    const moodPicker = host.querySelector("#solo-mood");
    const personal = host.querySelector("#solo-personal");
    let preference = saved ? null : SoloPreference.validate(WorkshopForest);
    if (!saved) {
      personal.disabled=false;
      personal.checked=true;
      try { personal.checked=localStorage.getItem("chordnote.rank")!=="off"; } catch {}
      personal.addEventListener("change",()=>{
        try { localStorage.setItem("chordnote.rank",personal.checked?"on":"off"); } catch {}
      });
    }
    const recent = [];
    let comparison = [];
    const genrePicker = host.querySelector("#solo-genres");
    const speedPicker = host.querySelector("#solo-speed");
    for (const name of SoloGenerator.genres) {
      const label = node("label");
      const input = node("input");
      input.type = "checkbox";
      input.value = name;
      label.append(input, node("span", "", name));
      genrePicker.append(label);
    }
    const options = host.querySelector(".gesture-options");
    let originalVariants = [];
    for (const id of SoloGenerator.techniques) {
      const label = node("label");
      const checkbox = node("input");
      checkbox.type = "checkbox";
      checkbox.value = id;
      checkbox.checked = true;
      label.append(checkbox, node("b", "", symbols[id]), node("span"));
      options.append(label);
    }
    function applyTechniques() {
      const enabled = [...options.querySelectorAll("input:checked")].map(input => input.value);
      results.variants = originalVariants.map(variant => SoloGenerator.articulate(variant, results.scale, enabled));
      renderResults();
    }
    options.addEventListener("change", () => {
      if (!results) return;
      if (personal.checked && preference) return generate(true);
      player.stop("idle");
      expanded = new Set([...ui.results.querySelectorAll(".solo-tab[open]")].map(el => el.closest("article").querySelector("button").dataset.soloPlay));
      applyTechniques();
    });
    function fretLabel(event) {
      const { fret, fromFret, technique } = event;
      if (!technique) return String(fret);
      if (technique === "bend") return fromFret + "b" + fret;
      if (technique === "slide") return (fromFret < fret ? "/" : "\\") + fret;
      if (technique === "vibrato") return fret + "~";
      return symbols[technique] + fret;
    }
    const pitchName = pitch => ChordAnalyzer.getPitchName(pitch, snapshot.accidental);
    const supported = typeof (window.AudioContext ?? window.webkitAudioContext) === "function";
    const transport = node("div","transport solo-transport");
    transport.hidden = true;
    const choice = node("select","solo-choice");
    const meter = node("span","bar-count");
    const listen = node("button","button button-primary");
    const halt = node("button","button button-secondary");
    listen.type = halt.type = "button";
    transport.append(choice, meter, listen, halt);
    choice.addEventListener("change", () => player.stop());
    halt.addEventListener("click", () => player.stop());
    listen.addEventListener("click", () => {
      const button = [...ui.results.querySelectorAll("[data-solo-play]")].find(b => b.dataset.soloPlay === choice.value);
      button?.click();
    });

    let wasActive = false;
    const player = SoloAudio.createPlayer({ prepare, onState() { updatePlayback(); if(wasActive!==player.active()){wasActive=player.active();onPlayback(); if (!wasActive) ratings();} } });
    function clear() { player.stop("idle"); transport.hidden = true; results = captured = null; originalVariants = []; ui.results.replaceChildren(); ui.warning.hidden = true; message = "changed"; error = null; }
    function updateMessage() { ui.message.classList.toggle("is-error", Boolean(error)); ui.message.textContent = error ? text("errors")[error] ?? text("errors").generic : text(message); }
    function updatePlayback() {
      const playback = player.status(), active = player.active();
      const variant = results?.variants.find(variant => variant.id === playback.variantId);
      const sounding = playback.state === "playing" ? variant?.events.find(event => event.tick <= playback.tick && event.tick + event.durationTicks > playback.tick) : null;
      ui.stop.disabled = halt.disabled = !active;
      listen.disabled = !supported || snapshot.muted || !snapshot.volume || active;
      if (results) {
        const bar = playback.state === "complete" ? results.bars :
          playback.state === "playing" ? Math.min(results.bars, 1 + Math.floor(playback.tick / 8)) : 0;
        const label = playback.state === "preparing" ? "…" : bar + " / " + results.bars;
        if (meter.textContent !== label) meter.textContent = label;
        transport.classList.toggle("sounding", active);
      }
      let status = !supported ? text("errors").unsupported : snapshot.muted ? text("muted") : !snapshot.volume ? text("zero") : "";
      if (playback.state === "error") status = text("errors")[playback.error] ?? text("errors").blocked;
      else if (playback.state === "preparing") status = text("preparing");
      else if (playback.state === "playing" && results) status = text("playing", text(playback.variantId), Math.min(results.bars, Math.floor(playback.tick / 8) + 1), results.bars);
      else if (!status && ["complete","stopped"].includes(playback.state)) status = text(playback.state);
      if (ui["play-status"].textContent !== status) ui["play-status"].textContent = status;
      ui.results.querySelectorAll("[data-solo-play]").forEach(button => { button.disabled = !supported || snapshot.muted || !snapshot.volume || active && button.dataset.soloPlay === playback.variantId; });
      ui.results.querySelectorAll("[data-solo-summary]").forEach(summary => { summary.textContent = [text("summary", results.bars, snapshot.bpm, captured.tuning.names[snapshot.language]), text(results.speed), ...(saved?.tone ? [GuitarTones.tones[saved.tone][snapshot.language]] : []), ...(results.mood ? [text(results.mood)] : []), ...results.genres].join(" · "); });
      const subdivisions = results?.speed === "fast" ? 2 : 1;
      ui.results.querySelectorAll("[data-solo-cell]").forEach(cell => {
        const playing = playback.state === "playing" && cell.dataset.soloVariant === playback.variantId && Math.floor(playback.tick * subdivisions) / subdivisions === Number(cell.dataset.soloCell);
        if (playing && !cell.classList.contains("is-current") && cell.parentElement.rowIndex === 1) {
          const pane = cell.closest(".solo-tab-scroll");
          const bounds = pane.getBoundingClientRect();
          const rect = cell.getBoundingClientRect();
          if (rect.right > bounds.right || rect.left < bounds.left) {
            pane.scrollLeft += rect.left - bounds.left - bounds.width / 3;
          }
        }
        cell.classList.toggle("is-current", playing);
        cell.classList.toggle("is-sounding", Boolean(sounding && sounding.midi !== null && cell.classList.contains("has-note") && cell.dataset.soloVariant === playback.variantId && Number(cell.dataset.soloCell) === sounding.tick));
        if (playing) cell.setAttribute("aria-current","true"); else cell.removeAttribute("aria-current");
      });
    }
    function renderTab(variant) {
      const fast = results.speed === "fast";
      const step = fast ? .5 : 1;
      const grid = node("div",fast ? "solo-tab-bars fast-tab" : "solo-tab-bars");
      for (let bar = 0; bar < variant.bars; bar++) {
        const group = node("section","solo-tab-bar"), label = text("barLabel",bar+1,captured.steps[bar%captured.steps.length].label);
        group.append(node("h4","",label));
        const scroll = node("div","solo-tab-scroll"), table = node("table","solo-tab-table");
        table.setAttribute("aria-label",label); scroll.tabIndex=0; scroll.setAttribute("role","region"); scroll.setAttribute("aria-label",`${text("tab")} · ${label}`);
        const thead=node("thead"), head=node("tr");head.append(node("th","",text("beat")));
        for(let tick=0;tick<8;tick+=step) {
          const beat = [String(Math.floor(tick/2)+1), "e", "&", "a"][(tick*2)%4];
          head.append(node("th","",beat));
        }
        thead.append(head);table.append(thead);const body=node("tbody");
        for(let string=0;string<6;string++) {
          const row=node("tr"), stringHead=node("th","",`${string+1} · ${pitchName(captured.tuning.midi[string]%12)}`); stringHead.scope="row";row.append(stringHead);
          for(let tick=0;tick<8;tick+=step) {
            const start=bar*8+tick, event=variant.events.find(event=>event.tick===start);
            const cell=node("td","",event?.midi===null?"r":event?.stringNumber===string+1?fretLabel(event):"—");
            cell.dataset.soloCell=start;cell.dataset.soloVariant=variant.id;
            if(event?.stringNumber===string+1) {cell.classList.add("has-note");cell.title=`${pitchName(event.midi%12)}${Math.floor(event.midi/12)-1} · ${text("duration",event.durationTicks/2)}`;}
            if (event?.technique && event.stringNumber === string + 1) {
              cell.classList.add("has-gesture");
              cell.title += " · " + text("techniqueNames")[event.technique] + " · " + text("techniqueHelp")[event.technique];
              cell.setAttribute("aria-label", cell.textContent + " · " + cell.title);
            }
            row.append(cell);
          }
          body.append(row);
        }
        table.append(body);scroll.append(table);group.append(scroll);grid.append(group);
      }
      return grid;
    }
    function describeTake(variant) {
      return SoloFeedback.take(variant,results,snapshot,ui.backing.checked,document.querySelector("#guitar-tone").value);
    }
    function feedbackControls(variant) {
      const group = node("div","solo-rating");
      group.dataset.rating = variant.id;
      group.setAttribute("role","group");
      group.setAttribute("aria-label",text("rate")+" · "+text(variant.id));
      for (const [field,value] of [["vote",1],["vote",-1],...[1,2,3,4,5].map(n=>["stars",n])]) {
        const star = field==="stars";
        const button = node("button",star?"rating-star":"rating-vote",star?"★":value===1?"👍":"👎");
        button.type = "button";
        button.title = star ? text("stars",value) : text(value===1?"like":"dislike");
        button.setAttribute("aria-label",button.title);
        button.dataset.field = field;
        button.dataset.value = value;
        button.addEventListener("click",()=>ratings(()=>SoloFeedback.toggle(describeTake(variant),button.dataset.field,value)));
        group.append(button);
      }
      return group;
    }
    function musicalFeatures(variant) {
      const f = describeTake(variant).features;
      const details = node("details","take-features");
      const grid = node("dl");
      const fmt = new Intl.NumberFormat(snapshot.language,{maximumFractionDigits:2});
      const pct = new Intl.NumberFormat(snapshot.language,{style:"percent",maximumFractionDigits:1});
      const values = [fmt.format(f.notesPerBar),fmt.format(f.rhythmEntropy)+" bit",fmt.format(f.melodicEntropy)+" bit",
        pct.format(f.motifRepeatRate),pct.format(f.techniqueRate),pct.format(f.chordToneFraction)];
      text("metrics").forEach((label,i)=>{
        const block = node("div");
        block.append(node("dt","",label),node("dd","",values[i]));
        grid.append(block);
      });
      details.append(node("summary","",text("insights")),grid,node("p","solo-hint",text("explain")));
      return details;
    }
    let ratingRequest = 0;
    async function ratings(action) {
      if (saved) return;
      const issue = host.querySelector("#rating-error");
      const download = host.querySelector("#rating-download");
      try {
        if (action) await action();
        const request = ++ratingRequest;
        const {rows,count,starred} = await SoloFeedback.query(results?.seed);
        if (request!==ratingRequest) return;
        issue.textContent = "";
        download.disabled = !count;
        host.querySelector("#rating-target").textContent = text("goal",starred);
        host.querySelector(".rating-goal progress").value = Math.min(starred,150);
        host.querySelector("#rating-count").textContent = text("ratings",count);
        ui.results.querySelectorAll("[data-rating]").forEach(group=>{
          const variant = results.variants.find(v=>v.id===group.dataset.rating);
          const row = SoloFeedback.find(rows,describeTake(variant));
          for (const button of group.children) {
            const field = button.dataset.field;
            const value = Number(button.dataset.value);
            button.setAttribute("aria-pressed",String(row?.[field]===value));
            button.classList.toggle("filled",field==="stars" && value<=row?.stars);
          }
        });
      } catch (error) {
        issue.textContent = text(error.message==="limit"?"full":"ratingError");
      }
    }
    function profileStatus(extra="") {
      if (saved) return;
      personal.disabled = !preference;
      host.querySelector("#profile-status").textContent =
        [preference ? text(preference===WorkshopForest?"builtIn":"custom")+" · "+text("profileReady",preference.count) : "",extra].filter(Boolean).join(" ");
    }
    if (!saved) {
      const file = host.querySelector("#profile-file");
      const load = host.querySelector("#profile-load");
      const ready = SoloFeedback.loadModel().then(model => {
        if (model) preference = SoloPreference.validate(model);
        profileStatus();
      }).catch(() => profileStatus(text("profileError")));
      load.addEventListener("click",()=>file.click());
      file.addEventListener("change",async()=>{
        const selected = file.files[0];
        if (!selected) return;
        load.disabled = true;
        try {
          await ready;
          if (selected.size > 32*1024*1024) throw new Error("profile");
          const imported = await SoloFeedback.importProfile(JSON.parse(await selected.text()));
          preference = imported.model;
          personal.checked = true;
          try { localStorage.setItem("chordnote.rank","on"); } catch {}
          profileStatus(text("profileAdded",imported.added));
          if (results) generate(true);
          await ratings();
        } catch (err) {
          profileStatus(text(err.message==="limit" ? "full" : "profileError"));
        } finally { file.value=""; load.disabled=false; }
      });
      host.querySelector("#rating-download").addEventListener("click",()=>ratings(()=>SoloFeedback.download()));
      document.querySelector("#guitar-tone").addEventListener("tonechange",()=>ratings());
      window.addEventListener("storage",e=>{if(e.key==="chordnote.ratingChanged" || e.key===null) ratings();});
    }
    function downloads(variant) {
      const box=node("div","solo-files");
      const menu=node("select");
      menu.setAttribute("aria-label",text("fileType"));
      for(const part of ["mix","lead","backingFile","tabFile"]) {
        const choice=node("option","",text(part));
        choice.value=part;
        menu.append(choice);
      }
      const button=node("button","button button-secondary",text("download"));
      button.type="button";
      const info=node("span","solo-hint");
      info.setAttribute("role","status");
      box.append(menu,button,info);
      button.addEventListener("click",async()=>{
        if (ui.tempo.getAttribute("aria-invalid")==="true") {ui.tempo.focus();return;}
        const part=menu.value, bpm=snapshot.bpm, current=results;
        const title="chord-note-"+variant.id+"-"+bpm+"bpm-"+part;
        let blob;
        button.disabled=menu.disabled=true;
        info.textContent="";
        try {
          if (part==="tabFile") {
            const grid=results.speed==="fast"?.5:1;
            const lines=[text("summary",variant.bars,bpm,captured.tuning.names[snapshot.language]),
              text(grid===1?"normalGrid":"fastGrid"),text("legend"),""];
            for(let bar=0;bar<variant.bars;bar++){
              lines.push(text("barLabel",bar+1,captured.steps[bar%captured.steps.length].label));
              for(let string=1;string<=6;string++){
                let line=string+" "+pitchName(captured.tuning.midi[string-1]%12).padEnd(3)+"|";
                for(let k=0;k<8;k+=grid){
                  const e=variant.events.find(event=>event.tick===bar*8+k);
                  const mark=e?.midi===null?"r":e?.stringNumber===string?fretLabel(e):"";
                  line+=mark.padEnd(6,"-");
                }
                lines.push(line+"|");
              }
              lines.push("");
            }
            blob=new Blob([lines.join("\n")],{type:"text/plain;charset=utf-8"});
          } else {
            info.textContent=text("preparing");
            const context=new OfflineAudioContext(2,1,44100);
            const synthesize=await prepare(context,GuitarAudio.synthesize);
            if (!synthesize.studioTone) {info.textContent=text("sampleRequired");return;}
            const audio=await StudioAudio.render(variant,{bpm,synthesize,
              part:part==="backingFile"?"backing":part,
              cancelled:()=>!box.isConnected || current!==results});
            if(!audio || !box.isConnected || current!==results)return;
            blob=new Blob([StudioAudio.wav(audio)],{type:"audio/wav"});
          }
          const link=node("a");
          const url=URL.createObjectURL(blob);
          link.href=url;
          link.download=title+(part==="tabFile"?".txt":".wav");
          link.click();
          setTimeout(()=>URL.revokeObjectURL(url),30000);
          info.textContent="";
        } catch {info.textContent=text("fileError");}
        finally {button.disabled=menu.disabled=false;}
      });
      return box;
    }

    function renderResults() {
      ui.results.replaceChildren();
      transport.hidden = !results;
      if(!results)return;
      const previous = choice.value;
      choice.replaceChildren(...results.variants.map(v => new Option(text(v.id),v.id)));
      if (results.variants.some(v => v.id === previous)) choice.value = previous;
      choice.setAttribute("aria-label", snapshot.language === "tr" ? "Solo seç" : "Select solo");
      meter.title = text("barOption",results.bars);
      listen.textContent = snapshot.language === "tr" ? "Çal" : "Play";
      listen.title = listen.textContent;
      halt.textContent = halt.title = snapshot.language === "tr" ? "Durdur" : "Stop";
      for(const variant of results.variants) {
        const card=node("article","solo-card"), heading=node("div","solo-card-heading"), titles=node("div");
        titles.append(node("h3","",text(variant.id)),node("p","",text(`${variant.id}Hint`)));
        const play=node("button","button button-primary",text("play"));play.type="button";play.dataset.soloPlay=variant.id;play.setAttribute("aria-label",`${text(variant.id)} · ${text("play")}`);const actions = node("div","solo-card-actions");
        actions.append(play);
        if (onSave) {
          const save = node("button","button button-secondary",text("saveSolo"));
          save.type = "button";
          save.setAttribute("aria-label", text(variant.id) + " · " + text("saveSolo"));
          save.addEventListener("click", () => {
            if (ui.tempo.getAttribute("aria-invalid") === "true") { ui.tempo.focus(); return; }
            player.stop("idle");
            onSave({ tone:document.querySelector("#guitar-tone").value, id:variant.id, bars:variant.bars, events:variant.events, genres:results.genres,
              speed:results.speed, mood:results.mood, bpm:snapshot.bpm, tuningId:captured.tuning.id,
              accidental:captured.accidental, backing:ui.backing.checked }, text(variant.id));
          });
          actions.append(save);
        }
        heading.append(titles,actions);
        const summary=node("p","solo-card-summary");summary.dataset.soloSummary=variant.id;
        const details=node("details","solo-tab");details.open=expanded.has(variant.id);details.append(node("summary","",`${text("tab")} · ${text("noteCount",variant.events.filter(event=>event.midi!==null).length)}`),node("p","solo-hint",text(results.speed==="fast"?"fastGrid":"normalGrid")+" "+text("legend")),renderTab(variant));
        const used = new Set(variant.events.map(e => e.technique).filter(Boolean));
        const key = node("div", "gesture-key");
        if (!used.size) key.textContent = text("plain");
        for (const id of used) {
          const label = node("details");
          label.append(node("summary", "", symbols[id] + " " + text("techniqueNames")[id]), node("p", "", text("techniqueHelp")[id]));
          key.append(label);
        }
        details.querySelector("summary").after(key);
        details.addEventListener("toggle",()=>{if(details.open)expanded.add(variant.id);else expanded.delete(variant.id);});card.append(heading,summary);
        if (!saved) card.append(feedbackControls(variant),musicalFeatures(variant));
        card.append(downloads(variant),details);
        ui.results.append(card);
      }
      ratings();
      const names=results.warnings.map(warning=>`${captured.steps[warning.index].label} (${warning.outside.map(pitchName).join(", ")})`).join(" · ");
      ui.warning.hidden=!names;ui.warning.textContent=names?text("warnings",names):"";
      updatePlayback();
    }
    function refresh() {
      snapshot=getSnapshot();
      const next=JSON.stringify({steps:snapshot.steps.map(step=>({root:step.root,pitchClasses:step.pitchClasses,notes:step.notes})),tuning:snapshot.tuning.midi});
      if(signature!==null&&signature!==next)clear();signature=next;
      const minBars = Math.max(4,Math.ceil(snapshot.steps.length/2)*2);
      for (const option of ui.bars.options) option.disabled = Number(option.value)<minBars;
      if (minBars<=12 && (!manualBars || Number(ui.bars.value)<minBars)) ui.bars.value=String(minBars);
      if(language!==snapshot.language||accidental!==snapshot.accidental) {
        profileStatus();
        language=snapshot.language;accidental=snapshot.accidental;
        host.querySelectorAll("[data-solo-copy]").forEach(el=>{el.textContent=text(el.dataset.soloCopy);});
        options.querySelectorAll("input").forEach(input => {
          input.parentElement.lastElementChild.textContent = text("techniqueNames")[input.value];
          input.parentElement.title = text("techniqueHelp")[input.value];
        });
        const root=ui.root.value,pattern=ui.scale.value;
        ui.root.replaceChildren(...Array.from({length:12},(_,pitch)=>{const option=node("option","",pitchName(pitch));option.value=pitch;return option;}));
        ui.scale.replaceChildren(...ScaleAnalyzer.patterns.map(pattern=>{const option=node("option","",pattern.names[language]);option.value=pattern.id;return option;}));
        ui.root.value=root;ui.scale.value=pattern;
        [...ui.bars.options].forEach(option=>{option.textContent=text("barOption",Number(option.value));});
        renderResults();
      }
      if(!manualScale&&!results) { const scale=ScaleAnalyzer.scales.find(scale=>scale.id===snapshot.suggestedScaleId)??ScaleAnalyzer.scales[0];ui.root.value=scale.root;ui.scale.value=scale.pattern.id; }
      if(lastBpm!==null&&lastBpm!==snapshot.bpm){player.stop();ui.tempo.removeAttribute("aria-invalid");if(error==="tempo")error=null;}lastBpm=snapshot.bpm;
      if(document.activeElement!==ui.tempo)ui.tempo.value=snapshot.bpm;
      ui.source.textContent=snapshot.steps.map(step=>step.label).join(" · ");
      ui.generate.disabled=!snapshot.steps.length||snapshot.steps.length>12;
      ui.generate.textContent=text(results?"again":"generate");
      if(!snapshot.steps.length)message="empty";else if(!results&&message==="empty")message="ready";
      if(snapshot.steps.length>12)error="length";
      ui.mute.textContent=text(snapshot.muted?"unmute":"mute");ui.mute.setAttribute("aria-pressed",String(snapshot.muted));ui.mute.disabled=!supported;
      syncAudio();updateMessage();updatePlayback();ratings();
    }
    function syncAudio() {
      const current=getSnapshot();snapshot.volume=current.volume;snapshot.muted=current.muted;
      player.setVolume(current.volume);player.setMuted(current.muted);
      ui.mute.textContent=text(snapshot.muted?"unmute":"mute");ui.mute.setAttribute("aria-pressed",String(snapshot.muted));
      updatePlayback();
    }
    function generate(reuseSeed = false) {
      if (ui.tempo.getAttribute("aria-invalid")==="true") {ui.tempo.focus();return;}
      const openCards = reuseSeed ? new Set(expanded) : new Set(["melodic"]);
      clear();snapshot=getSnapshot();
      try {
        const scale=ScaleAnalyzer.scales.find(scale=>scale.root===Number(ui.root.value)&&scale.pattern.id===ui.scale.value);
        let seed = reuseSeed ? lastSeed : Math.floor(Math.random()*0x100000000);
        if (!reuseSeed && seed===lastSeed) seed=(seed+1)>>>0;
        const genres = [...genrePicker.querySelectorAll(":checked")].map(input => input.value);
        const speed = speedPicker.querySelector(":checked").value;
        const mood = moodPicker.querySelector(":checked").value;
        if (!reuseSeed) comparison = recent.slice();
        results=SoloPreference.select({steps:snapshot.steps,scale:scale.pitchClasses,tuning:snapshot.tuning.midi,
          bars:Number(ui.bars.value),genres,speed,mood,seed,recent:comparison, guitarJam:jamPicker.checked},
          personal.checked ? preference : null,
          [...options.querySelectorAll("input:checked")].map(input=>input.value), SoloGenerator, SoloFeatures);
        results.scaleId = scale.id;
        lastSeed=seed;
        recent.push(...results.variants.map(SoloGenerator.fingerprint));
        if (recent.length>36) recent.splice(0,recent.length-36);
        captured=structuredClone(snapshot);message="generated";expanded=openCards;originalVariants=results.variants;applyTechniques();ui.generate.textContent=text("again");
      } catch(problem) {error=problem.code??"generic";}
      updateMessage();
    }
    ui.generate.addEventListener("click", () => generate());
    for (const picker of [genrePicker, speedPicker, moodPicker, jamPicker, personal]) {
      picker.addEventListener("change", () => {
        if (results) generate(true);
      });
    }
    [ui.root,ui.scale].forEach(select=>select.addEventListener("change",()=>{manualScale=true;clear();refresh();}));
    ui.bars.addEventListener("change",()=>{manualBars=true;clear();refresh();});
    ui.backing.addEventListener("change",()=>{player.stop();ratings();});
    ui.tempo.addEventListener("change",()=>{const bpm=Number(ui.tempo.value);if(!Number.isInteger(bpm)||bpm<40||bpm>200){ui.tempo.setAttribute("aria-invalid","true");error="tempo";updateMessage();player.stop();return;}ui.tempo.removeAttribute("aria-invalid");error=null;onTempo(bpm);refresh();});
    ui.mute.addEventListener("click",()=>{onMute();refresh();});
    ui.stop.addEventListener("click",()=>player.stop());
    ui.results.addEventListener("click",async event=>{
      const button=event.target.closest("[data-solo-play]");if(!button||!results)return;
      if(ui.tempo.getAttribute("aria-invalid")==="true"){error="tempo";updateMessage();return;}
      const variant=results.variants.find(item=>item.id===button.dataset.soloPlay);if(!variant)return;
      choice.value = variant.id;
      beforePlay();syncAudio();const details=button.closest("article").querySelector(".solo-tab");details.open=true;
      await player.play(variant,getSnapshot().bpm,ui.backing.checked);
    });
    if (saved) {
      // Reuse the same TAB renderer and transport without running generation.
      for (const child of [...host.children]) {
        if (!child.matches(".solo-actions, #solo-source, #solo-play-status, #solo-results")) child.remove();
      }
      ui.generate.remove();
      ui.backing.checked = saved.withBacking;
      expanded = new Set([saved.id]);
      captured = snapshot;
      results = { bars:saved.bars, mood:saved.mood, speed:saved.speed, genres:saved.genres, warnings:[], variants:[saved] };
    }
    host.append(transport);
    refresh();
    function quick(genre) {
      clear();
      manualScale=false;
      for (const input of genrePicker.querySelectorAll("input")) input.checked=input.value===genre;
      ui.tempo.removeAttribute("aria-invalid");
      refresh();
      ui.tempo.value=snapshot.bpm;
      if(genre)generate();
    }
    return Object.freeze({refresh,quick,syncAudio,stop:()=>player.stop(),active:player.active,dispose:player.dispose});
  }
  return Object.freeze({create});
})();
