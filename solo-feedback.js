"use strict";

// Only explicitly rated takes enter the dataset. No audio, titles or URLs.
const SoloFeedback = (() => {
  const key = "chordnote.feedback.v1";
  const limit = 300;
  function read(storage) {
    const raw = storage.getItem(key);
    if (raw === null) return [];
    const value = JSON.parse(raw);
    if (value?.version !== 1 || !Array.isArray(value.rows) || value.rows.length > limit ||
        value.rows.some(row => !Array.isArray(row?.take?.events) || ![null,1,-1].includes(row.vote) ||
          ![null,1,2,3,4,5].includes(row.stars))) throw new Error("invalid");
    return value.rows;
  }
  function take(variant, results, snapshot, backing, tone) {
    const notes = variant.events.filter(e=>e.midi!==null);
    const pitches = notes.map(n=>n.midi);
    const intervals = pitches.slice(1).map((p,i)=>p-pitches[i]);
    return {
      engine:"0.7.0", seed:results.seed, profile:variant.id, mood:results.mood,
      genres:results.genres, speed:results.speed, scale:results.scaleId, bars:variant.bars,
      bpm:snapshot.bpm, tuning:snapshot.tuning.id, tone, backing,
      chords:snapshot.steps.map(step=>({root:step.root, midi:step.notes.map(note=>note.midi)})),
      features:{
        notesPerBar:notes.length/variant.bars, pitchSpan:Math.max(...pitches)-Math.min(...pitches),
        strings:new Set(notes.map(n=>n.stringNumber)).size,
        meanLeap:intervals.reduce((s,n)=>s+Math.abs(n),0)/Math.max(1,intervals.length),
        restFraction:1-notes.reduce((sum,n)=>sum+n.durationTicks,0)/variant.totalTicks
      },
      events:variant.events
    };
  }
  function find(rows,take) {
    const signature = JSON.stringify(take);
    return rows.find(row=>JSON.stringify(row.take)===signature);
  }
  function toggle(storage,take,field,value) {
    if (!(field==="vote" && [-1,1].includes(value) || field==="stars" && [1,2,3,4,5].includes(value))) throw new Error("invalid");
    const rows = read(storage);
    let row = find(rows,take);
    if (!row) {
      if (rows.length>=limit) throw new Error("limit");
      row = {take, vote:null, stars:null};
      rows.push(row);
    }
    row[field] = row[field]===value ? null : value;
    row.updatedAt = new Date().toISOString();
    if (!row.stars && !row.vote) rows.splice(rows.indexOf(row),1);
    storage.setItem(key,JSON.stringify({version:1,rows}));
    return rows;
  }
  function download(storage) {
    const rows = read(storage);
    const file = new Blob([JSON.stringify({version:1,rows},null,2)],{type:"application/json"});
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = "chord-note-feedback.json";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),10000);
  }
  return Object.freeze({key,read,take,find,toggle,download});
})();
if (typeof module !== "undefined" && module.exports) module.exports = SoloFeedback;
