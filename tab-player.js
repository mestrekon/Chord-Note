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

function createTabPlayer(editor,tuning,tr) {
  const $ = id => document.getElementById(id);
  const play = $("tab-play"), halt = $("tab-stop"), bpm = $("tab-bpm");
  const tone = $("tab-tone"), message = $("tab-audio-status");
  let timer, generation=0, active=false, cursor=0, tempo=90;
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
  function stop(restore=true) {
    generation++;
    clearTimeout(timer);
    guitar.stop();
    if (active) {
      editor.mark(null);
      if (restore) editor.restore(cursor);
    }
    active=false;
    controls();
  }
  function refresh() {
    message.textContent="";
    if (active) stop(false);
    else controls();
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
    const steps=tabSteps(editor.snapshot(),getTuning(tuning.value).midi);
    if(!steps.length) return;
    const token=++generation;
    cursor=editor.position();
    message.textContent="";
    active=true;
    controls();
    let deadline=clock(), first=true;
    async function tick(index) {
      if (generation!==token) return;
      const remaining=deadline-clock();
      if (remaining>5) {
        timer=setTimeout(()=>tick(index),remaining);
        return;
      }
      if(index===steps.length) {stop();return;}
      try {
        const notes=steps[index];
        if (notes.length) {
          const played=await guitar.play(notes);
          if(generation!==token) return;
          if(!played) {stop();return;}
          // The sample download and permission dialog are outside musical time.
          if(first) {deadline=clock();first=false;}
        } else guitar.stop();
        editor.mark(index);
        const interval=30000/tempo;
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
  // Let a click on the currently visible page edit that page, even during playback.
  for (const type of ["pointerdown","keydown","focusin"]) {
    $("convert").addEventListener(type,()=>{if(active)stop(false);},true);
  }
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
  window.addEventListener("pagehide",()=>stop());
  return {refresh,language,settings:()=>({bpm:tempo,tone:tone.value}),restore(tab){
    if(tab.tone) bank.restore(tab.tone);
    if(tab.bpm) bpm.value=tempo=tab.bpm;
  }};
}

if (typeof module !== "undefined") module.exports = {tabSteps};
