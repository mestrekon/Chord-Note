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
      return {...note,beats,technique,delta};
    });
    return {voices,beats:voices.length?Math.min(...voices.map(v=>v.beats)):.5};
  });
}

function tabArticulation(notes,beat) {
  return (source,gain,start,stringNumber)=>{
    const {technique,beats,delta}=notes.find(v=>v.stringNumber===stringNumber);
    const duration=beat*beats;
    const legato=technique==="hammer" || technique==="pull";
    const mute=technique==="mute";
    const length=mute?Math.min(.14,duration*.68):duration;
    const end=start+length;
    const level=gain.gain.value*(legato ? .82 : 1);
    const pitch=source.detune;
    if(legato || technique==="slide") {
      pitch.setValueAtTime(-100*delta,start);
      pitch.linearRampToValueAtTime(0,start+Math.min(legato ? .022 : .17,length*.52));
    } else if(technique==="bend") {
      pitch.setValueAtTime(0,start+length*.12);
      pitch.linearRampToValueAtTime(200,start+Math.min(length*.75,.28));
    } else if(technique==="vibrato") {
      const curve=Float32Array.from({length:128},(_,i)=>Math.sin(i/127*length*34)*26*Math.min(1,i/24));
      pitch.setValueCurveAtTime(curve,start,length);
    }
    const env=gain.gain;
    env.setValueAtTime(0,start);
    env.linearRampToValueAtTime(level,start+Math.min(length*.18,legato ? .012 : .003));
    if(mute) env.exponentialRampToValueAtTime(.0001,end);
    else {
      env.setValueAtTime(level,end-Math.min(.04,length*.24));
      env.linearRampToValueAtTime(0,end);
    }
    source.start(start,legato ? .025 : 0);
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
  // The audio clock may start later than the page clock on the first gesture.
  const clock = () => context ? context.currentTime*1000 : performance.now();

  function controls() {
    play.disabled = active || !editor.hasNotes();
    halt.disabled = !active;
  }
  function stop() {
    generation++;
    clearTimeout(timer);
    guitar.stop();
    if (active) editor.mark(null);
    active=false;
    controls();
  }
  function refresh() {
    message.textContent="";
    controls();
  }
  function language() {
    stop();
    bank.update();
    for(const [button,title] of [[play,tr("TAB’ı çal","Play TAB")],[halt,tr("Durdur","Stop")]]) {
      button.title=title;
      button.setAttribute("aria-label",title);
    }
  }
  async function start() {
    if(active || !bpm.reportValidity()) return;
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
