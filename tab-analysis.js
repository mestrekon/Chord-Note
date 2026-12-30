"use strict";

const TabAnalysis = (() => {
  const scales = typeof module !== "undefined" ? require("./scales.js") : ScaleAnalyzer;
  const note = n => ["C","C♯","D","E♭","E","F","F♯","G","A♭","A","B♭","B"][n%12];

  function readTab(text) {
    const lines = text.trim().split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
    if (!lines.length || lines.length % 6 || text.length > 12000) throw Error("rows");
    const blocks = [];
    for (let block=0; block<lines.length; block+=6) {
      const group = [];
      for (let row=0; row<6; row++) {
        const body = lines[block+row].replace(/^(?:[a-gA-G][#b♯♭]?\s*(?=[|:–—-])|[1-6]\s*(?=[|:]))/,"").replace(/^[:|]/,"");
        if (!/^[0-9\s|·xXhHpPbBrR~^/\\–—-]*$/.test(body)) throw Error("syntax");
        for (const match of body.matchAll(/\d+/g)) {
          if (match[0].length>2 || Number(match[0])>24) throw Error("fret");
          group.push({ column:match.index, row, fret:Number(match[0]) });
        }
      }
      blocks.push(group.sort((a,b)=>a.column-b.column));
    }
    if (!blocks.some(group=>group.length)) throw Error("empty");
    return blocks;
  }

  function parse(text, tuning) {
    return readTab(text).flat().map(n=>tuning[n.row]+n.fret);
  }

  // Imported tabs use arbitrary spacing. Keep simultaneous notes in one column.
  function grid(text) {
    const rows = Array.from({length:6},()=>[]);
    let offset = 0;
    for (const group of readTab(text)) {
      const aligned = group.every(n=>n.column%3===1);
      const columns = [...new Set(group.map(n=>n.column))];
      const positions = new Map(columns.map((v,i)=>[v,aligned ? (v-1)/3 : i]));
      for (const n of group) rows[n.row][offset+positions.get(n.column)] = n.fret;
      offset += columns.length ? positions.get(columns.at(-1))+1 : 0;
    }
    return rows;
  }

  function serialize(rows) {
    const width = Math.max(1,...rows.map(r=>r.length));
    return rows.map(row=>"|"+Array.from({length:width},(_,i)=>
      "-"+String(row[i]??"").padEnd(2,"-")).join("")).join("\n");
  }

  function rank(notes) {
    const search = scales.search(notes);
    const pitches = notes.map(n=>n%12);
    const weights = Array(12).fill(0);
    for (const n of pitches) weights[n] += 4/pitches.length;
    weights[pitches[0]] += 2;
    weights[pitches.at(-1)] += 3;
    const choices = search.matches.length ? search.matches : search.nearby;
    function score(scale) {
      const common = ["ionian","aeolian"].includes(scale.pattern.id);
      const compact = scale.pattern.family === "pentatonic";
      return weights[scale.root] + (common?4:compact?2:0) +
        (scale.extra.length===0 ? 3 : 0) - scale.extra.length*.32 +
        (pitches.includes((scale.root+7)%12) ? 1 : 0);
    }
    return choices.filter(s=>s.outside.length===choices[0].outside.length)
      .sort((a,b)=>score(b)-score(a));
  }

  function chords(notes, scale) {
    const pitches = notes.map(n=>n%12);
    const unique = [...new Set(pitches)];
    const candidates = [];
    for (const root of scale.pitchClasses) {
      const inside = distance => scale.pitchClasses.includes((root+distance)%12);
      for (const [suffix,third,fifth] of [["",4,7],["m",3,7],["dim",3,6]]) {
        if (!inside(third) || !inside(fifth)) continue;
        const tones = [root,(root+third)%12,(root+fifth)%12];
        const shared = unique.filter(n=>tones.includes(n));
        if (!shared.length) continue;
        const variants = [];
        const name = note(root);
        const add = (distance,ext,kind) => {
          if (inside(distance)) variants.push({name:name+ext,kind,pitch:(root+distance)%12});
        };
        if (fifth===7) {
          add(10,suffix+"7","seven");
          add(11,suffix+"maj7","seven");
          add(2,suffix+"add9","nine");
          add(5,"sus4","sus");
          add(9,suffix+"6","six");
        } else add(10,"m7♭5","seven");
        variants.sort((a,b)=>Number(unique.includes(b.pitch))-Number(unique.includes(a.pitch)));
        const score = shared.length + 3*pitches.filter(n=>tones.includes(n)).length/pitches.length +
          (scale.root===root?1.5:0) + (tones.includes(pitches.at(-1)) ? .6 : 0) - (fifth===6?1:0);
        candidates.push({name:name+suffix, tones, shared, variants:variants.slice(0,2), score});
      }
    }
    return candidates.sort((a,b)=>b.score-a.score).slice(0,4);
  }
  return {parse,grid,serialize,rank,chords,note};
})();
if (typeof module !== "undefined") module.exports = TabAnalysis;
