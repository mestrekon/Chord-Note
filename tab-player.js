"use strict";

function tabSteps(rows, tuning) {
  const steps = [];
  for (let string=0; string<rows.length; string++) {
    rows[string].forEach((fret,i)=>{
      if (fret == null) return;
      (steps[i] ??= []).push({midi:tuning[string]+fret,stringNumber:string+1});
    });
  }
  return Array.from(steps, notes=>notes ?? []);
}

// Notes in a column start together. The shortest note sets the next onset.
function tabTiming(rows,tuning,expression) {
  const specs=new Map(expression.map(a=>[a[0]+":"+a[1],a]));
  const previous=[];
  return tabSteps(rows,tuning).map((notes,i)=>{
    const voices=notes.map(note=>{
      const row=note.stringNumber-1;
      const spec=specs.get(row+":"+i);
      const beats=4/(spec?.[2]??8);
      const delta=note.midi-(previous[row]??note.midi);
      previous[row]=note.midi;
      let technique=spec?.[3]??"";
      if ((technique==="hammer" && delta<=0) || (technique==="pull" && delta>=0) ||
          (technique==="slide" && delta===0)) technique="";
      return {...note,beats,technique,delta,slidePercent:spec?.[4]??0};
    });
    return {voices,beats:voices.length?Math.min(...voices.map(v=>v.beats)):.5};
  });
}

function slideSeconds(length,percent) {
  return percent ? length*percent/100 : Math.min(.17,length*.52);
}

function tabArticulation(notes,beat) {
  return (source,gain,start,stringNumber)=>{
    const {technique,beats,delta,slidePercent}=notes.find(v=>v.stringNumber===stringNumber);
    const duration=beat*beats;
    const legato=technique==="hammer" || technique==="pull";
    const mute=technique==="mute";
    const length=mute?Math.min(.14,duration*.68):duration;
    const end=start+length;
    const hammer=technique==="hammer";
    const level=gain.gain.value*(hammer ? .76 : legato ? .86 : 1);
    const pitch=source.detune;
    if(legato) {
      // Keep the target pitch fixed. Skip the pick and shape the finger attack.
      const tone=source.context.createBiquadFilter();
      tone.type="lowpass";
      tone.Q.value=-3;
      tone.frequency.setValueAtTime(hammer ? 3300 : 7500,start);
      tone.frequency.exponentialRampToValueAtTime(hammer ? 1850 : 3700,start+Math.min(.042,length*.45));
      source.disconnect(gain);
      source.connect(tone);
      tone.connect(gain);
    } else if(technique==="slide") {
      pitch.setValueAtTime(-100*delta,start);
      pitch.linearRampToValueAtTime(0,start+slideSeconds(length,slidePercent));
    } else if(technique==="bend") {
      pitch.setValueAtTime(0,start+length*.12);
      pitch.linearRampToValueAtTime(200,start+Math.min(length*.75,.28));
    } else if(technique==="vibrato") {
      const curve=Float32Array.from({length:128},(_,i)=>Math.sin(i/127*length*34)*26*Math.min(1,i/24));
      pitch.setValueCurveAtTime(curve,start,length);
    }
    const env=gain.gain;
    env.setValueAtTime(0,start);
    if(legato) {
      env.linearRampToValueAtTime(level*(hammer ? 1.17 : 1.32),start+(hammer ? .003 : .0015));
      env.exponentialRampToValueAtTime(level,start+Math.min(length*.4,hammer ? .018 : .032));
    } else env.linearRampToValueAtTime(level,start+Math.min(length*.18,.003));
    if(mute) env.exponentialRampToValueAtTime(.0001,end);
    else {
      env.setValueAtTime(level,end-Math.min(.04,length*.24));
      env.linearRampToValueAtTime(0,end);
    }
    source.start(start,hammer ? .042 : legato ? .014 : 0);
    source.stop(end);
  };
}

function createTabPlayer(editor,tuning,tr) {
  const $ = id => document.getElementById(id);
  const play = $("tab-play"), halt = $("tab-stop"), bpm = $("tab-bpm");
  const tone = $("tab-tone"), message = $("tab-audio-status");
  let timer, generation=0, active=false, tempo=90;
  const bank = GuitarTones.bind(tone,$("tab-tone-status"),stop,true);
  let context;
  const guitar = GuitarAudio.createPlayer({volume:.55,prepare(ctx,fallback) {
    context=ctx;
    return bank.prepare(ctx,fallback);
  }});
  const panel=$("tab-volume"), level=$("tab-level"), previewLevel=$("preview-level");
  const toggle=$("preview-switch"), mixerKey="chordnote.tab.mixer";
  const preview=GuitarAudio.createPlayer({volume:.32,prepare:bank.prepare});
  let lastLevel=32;
  try {
    const prefs=JSON.parse(localStorage.getItem(mixerKey));
    if(prefs) {
      if(Number.isFinite(prefs.tab))level.value=prefs.tab;
      if(Number.isFinite(prefs.preview))previewLevel.value=prefs.preview;
      if(prefs.last>0 && prefs.last<=100)lastLevel=prefs.last;
    }
  } catch {}
  function mixerLabels() {
    const summary=panel.querySelector("summary");
    summary.title=tr("Ses düzeyi","Volume");
    summary.setAttribute("aria-label",summary.title);
    const enabled=previewLevel.valueAsNumber>0;
    toggle.setAttribute("aria-pressed",String(enabled));
    toggle.textContent=tr(enabled?"Önizleme açık · K":"Önizleme kapalı · K",enabled?"Preview on · K":"Preview off · K");
    summary.classList.toggle("silent",!level.valueAsNumber && !enabled);
  }
  let pendingPreview;
  function cancelPreview() {
    clearTimeout(pendingPreview);
    preview.stop();
  }
  function volumeChanged() {
    const tab=level.valueAsNumber, audition=previewLevel.valueAsNumber;
    if(audition)lastLevel=audition;
    else cancelPreview();
    for(const slider of [level,previewLevel])slider.parentElement.style.setProperty("--level",slider.value+"%");
    guitar.setVolume(tab/100);
    preview.setVolume(audition/100);
    if(!tab && active)stop();
    mixerLabels();
    try { localStorage.setItem(mixerKey,JSON.stringify({tab,preview:audition,last:lastLevel})); } catch {}
  }
  function togglePreview() {
    previewLevel.value=previewLevel.valueAsNumber?0:lastLevel;
    volumeChanged();
    $("edit-feedback").textContent=toggle.textContent;
    editor.focusCell();
  }
  for(const slider of [level,previewLevel]) {
    slider.oninput=volumeChanged;
    slider.addEventListener("pointerup",()=>setTimeout(()=>editor.focusCell(),0));
  }
  volumeChanged();
  toggle.onclick=togglePreview;
  panel.querySelector("summary").addEventListener("click",e=>{
    if(e.detail)queueMicrotask(editor.focusCell);
  });
  document.addEventListener("pointerdown",e=>{if(!panel.contains(e.target))panel.open=false;});
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape" && panel.open) {panel.open=false;editor.focusCell();return;}
    if(e.altKey || e.ctrlKey || e.metaKey || e.isComposing || e.repeat || e.key.toLowerCase()!=="k")return;
    if(!e.target.matches(".tab-slot") && e.target.closest("input,textarea,select,[contenteditable=true]"))return;
    e.preventDefault();
    togglePreview();
  });
  $("tab-grid").addEventListener("tab-preview",e=>{
    cancelPreview();
    const {row,col,fret,pending}=e.detail;
    if(fret==null || !previewLevel.valueAsNumber)return;
    const steps=tabTiming(editor.snapshot(),getTuning(tuning.value).midi,editor.expression());
    const note=steps[col].voices.find(n=>n.stringNumber===row+1);
    const slide=note.technique==="slide";
    const voice=slide ? note : {...note,beats:1};
    message.textContent="";
    const sound=()=>preview.play([voice],{articulate:tabArticulation([voice],slide ? 60/tempo : .55)})
      .catch(()=>{message.textContent=tr("Nota çalınamadı.","Preview unavailable.");});
    // Allow the second digit of frets 10–24 to replace the first before sounding.
    if(pending)pendingPreview=setTimeout(sound,170);
    else sound();
  });
  // The audio clock may start later than the page clock on the first gesture.
  const clock = () => context ? context.currentTime*1000 : performance.now();

  function controls() {
    $("tab-midi").disabled = !editor.hasNotes();
    play.disabled = active || $("tab-midi").disabled;
    halt.disabled = !active;
  }
  function stop() {
    generation++;
    clearTimeout(timer);
    guitar.stop();
    cancelPreview();
    if (active) editor.mark(null);
    active=false;
    controls();
  }
  function refresh() {
    clearTimeout(pendingPreview);
    message.textContent="";
    controls();
  }
  function language() {
    stop();
    bank.update();
    mixerLabels();
    for(const [button,title] of [[play,tr("TAB’ı çal","Play TAB")],[halt,tr("Durdur","Stop")]]) {
      button.title=title;
      button.setAttribute("aria-label",title);
    }
  }
  async function start() {
    if(active || !bpm.reportValidity()) return;
    if(!level.valueAsNumber) {
      panel.open=true;
      level.focus();
      return;
    }
    cancelPreview();
    const steps=tabTiming(editor.snapshot(),getTuning(tuning.value).midi,editor.expression());
    if(!steps.length) return;
    const token=++generation;
    editor.follow();
    message.textContent="";
    active=true;
    controls();
    let deadline=clock(), release=0, first=true;
    async function tick(index) {
      if (generation!==token) return;
      const remaining=deadline-clock();
      if (remaining>5) {
        timer=setTimeout(()=>tick(index),remaining);
        return;
      }
      if(index===steps.length) {
        if(release>clock()+5) timer=setTimeout(()=>tick(index),release-clock());
        else stop();
        return;
      }
      try {
        const {voices:notes,beats}=steps[index], beat=60/tempo;
        if (notes.length) {
          const played=await guitar.play(notes,{articulate:tabArticulation(notes,beat)});
          if(generation!==token) return;
          if(!played) {stop();return;}
          // The sample download and permission dialog are outside musical time.
          if(first) {deadline=clock();first=false;}
          release=Math.max(release,clock()+12+Math.max(...notes.map(n=>n.beats))*beat*1000);
        }
        editor.mark(index);
        const interval=beats*beat*1000;
        if (clock()-deadline>=interval) deadline=clock();
        deadline+=interval;
        timer=setTimeout(()=>tick(index+1),Math.max(0,deadline-clock()));
      } catch {
        if(generation!==token)return;
        stop();
        message.textContent=tr("Ses başlatılamadı. Tekrar dene.","Audio could not start. Try again.");
      }
    }
    await tick(0);
  }
  bpm.addEventListener("input",()=>{if(bpm.validity.valid)tempo=bpm.valueAsNumber;});
  play.onclick=start;
  halt.onclick=()=>stop();
  document.addEventListener("keydown",event=>{
    if(event.code!=="Space" || event.altKey || event.ctrlKey || event.metaKey || event.isComposing)return;
    if(!event.target.matches(".tab-slot,#tab-bpm") &&
        event.target.closest("input,textarea,select,[contenteditable=true],summary,a"))return;
    event.preventDefault();
    if(event.repeat)return;
    if(active)stop();
    else if(!play.disabled)start();
    editor.focusCell();
  });
  for(const id of ["demo","reset-tab","import-tab"]) $(id).addEventListener("click",stop,true);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
  window.addEventListener("pagehide",()=>stop());
  return {stop,refresh,language,settings:()=>({bpm:tempo,tone:tone.value}),restore(tab){
    if(tab.tone) bank.restore(tab.tone);
    if(tab.bpm) bpm.value=tempo=tab.bpm;
  }};
}

if (typeof module !== "undefined") module.exports = {tabSteps,tabTiming,tabArticulation};
