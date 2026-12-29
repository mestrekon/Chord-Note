"use strict";

const SoloFeedback = (() => {
  const features = typeof module !== "undefined" ? require("./solo-features.js") : SoloFeatures;
  const key = "chordnote.feedback.v1";
  const limit = 2000;

  function enrich(row) {
    if (!Array.isArray(row?.take?.events) || !Number.isInteger(row.take.seed) ||
        ![null,1,-1].includes(row.vote) || ![null,1,2,3,4,5].includes(row.stars)) throw new Error("invalid");
    const {take,vote,stars,updatedAt} = row;
    return {take:{...take,features:features.extract(take)},vote,stars,updatedAt};
  }
  function read(storage) {
    const raw = storage.getItem(key);
    if (raw === null) return [];
    const value = JSON.parse(raw);
    if (value?.version !== 1 || !Array.isArray(value.rows) || value.rows.length>limit) throw new Error("invalid");
    return value.rows.map(enrich);
  }
  function take(variant, results, snapshot, backing, tone) {
    const data = {
      engine:"0.7.4", preferenceCount:results.preferenceCount ?? null, model:results.guitarJam ? "guitarjam-v1" : "rules", seed:results.seed, profile:variant.id, mood:results.mood,
      genres:results.genres, speed:results.speed, scale:results.scaleId, bars:variant.bars,
      bpm:snapshot.bpm, tuning:snapshot.tuning.id, tone, backing,
      chords:snapshot.steps.map(step=>({root:step.root, midi:step.notes.map(note=>note.midi)})),
      events:variant.events
    };
    return {...data,features:features.extract(data)};
  }
  // Feature revisions do not turn the same performance into a second rating.
  function identity(t) {
    return JSON.stringify([t.seed,t.profile,t.mood,t.genres,t.speed,t.scale,t.bars,t.bpm,
      t.tuning,t.tone,t.backing,t.chords,t.events,t.model ?? "rules"]);
  }
  function find(rows,take) {
    const signature = identity(take);
    return rows.find(row=>identity(row.take)===signature);
  }
  function change(existing,take,field,value,count) {
    if (!(field==="vote" && [-1,1].includes(value) || field==="stars" && [1,2,3,4,5].includes(value))) throw new Error("invalid");
    if (!existing && count>=limit) throw new Error("limit");
    const row = existing ? {...existing} : {take,vote:null,stars:null};
    row[field] = row[field]===value ? null : value;
    row.updatedAt = new Date().toISOString();
    return row.stars || row.vote ? row : null;
  }

  // Import the old localStorage dataset exactly once, atomically with database
  // creation. A failed upgrade rolls back. The original JSON stays untouched.
  let connection;
  function open() {
    if (!connection) connection = new Promise((resolve,reject)=>{
      const request = indexedDB.open("chordnote.feedback",2);
      request.onupgradeneeded = () => {
        try {
          request.result.createObjectStore("models");
          if (request.result.objectStoreNames.contains("ratings")) return;
          const store = request.result.createObjectStore("ratings",{keyPath:"id",autoIncrement:true});
          store.createIndex("seed","take.seed");
          store.createIndex("stars","stars");
          for (const row of read(localStorage)) store.add(row);
        } catch { request.transaction.abort(); }
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {db.close();connection=null;};
        resolve(db);
      };
      request.onerror = () => reject(request.error);
    }).catch(error=>{connection=null;throw error;});
    return connection;
  }

  // Read only the candidates sharing the current seed, even for a full dataset.
  async function query(seed,edit) {
    const db = await open();
    return new Promise((resolve,reject)=>{
      const tx = db.transaction("ratings",edit?"readwrite":"readonly");
      const store = tx.objectStore("ratings");
      const count = store.count(), starred = store.index("stars").count();
      const matches = seed===undefined ? null : store.index("seed").getAll(seed);
      let failure;
      if (edit) matches.onsuccess = () => {
        try {
          const old = find(matches.result,edit.take);
          const row = change(old,edit.take,edit.field,edit.value,count.result);
          if (row) store.put(row);
          else store.delete(old.id);
        } catch (error) { failure=error;tx.abort(); }
      };
      tx.onabort = ()=>reject(failure ?? tx.error);
      tx.oncomplete = ()=>resolve({count:count.result,starred:starred.result,rows:matches?.result??[]});
    });
  }
  async function toggle(take,field,value) {
    await query(take.seed,{take,field,value});
    try { localStorage.setItem("chordnote.ratingChanged",String(Date.now())); } catch {}
  }
  function mergeRows(existing, incoming) {
    const seen = new Set(existing.map(row => identity(row.take)));
    const added = [];
    for (const row of incoming) {
      const signature = identity(row.take);
      if (seen.has(signature)) continue;
      seen.add(signature);
      added.push(row);
    }
    if (existing.length + added.length > limit) throw new Error("limit");
    return added;
  }

  async function loadModel() {
    const db = await open();
    return new Promise((resolve,reject) => {
      const request = db.transaction("models").objectStore("models").get("personal");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function importProfile(bundle) {
    const model = SoloPreference.validate(bundle?.preference);
    if (bundle.version !== 1 || bundle.featureVersion !== "0.7.1" ||
        !Array.isArray(bundle.rows) || bundle.rows.length > limit) throw new Error("profile");
    const rows = bundle.rows.map(row => {
      const t = row?.take;
      if (!Array.isArray(t?.events) || t.events.length > 192 || !Array.isArray(t.chords) ||
          t.chords.length > 12 || t.chords.some(c => !Array.isArray(c.midi) ||
            !c.midi.length || c.midi.length > 6 || c.midi.some(m => !Number.isInteger(m) || m<0 || m>127)) ||
          t.events.some(e => !Number.isFinite(e.tick) || e.tick<0 ||
            !Number.isFinite(e.durationTicks) || e.durationTicks<=0 || e.tick+e.durationTicks>t.bars*8 ||
            (e.midi!==null && (!Number.isInteger(e.midi) || e.midi<0 || e.midi>127)))) {
        throw new Error("profile");
      }
      return enrich(row);
    });
    if (rows.filter(row => row.stars).length !== model.count ||
        mergeRows([],rows).length !== rows.length) throw new Error("profile");

    const db = await open();
    return new Promise((resolve,reject) => {
      const tx = db.transaction(["ratings","models"],"readwrite");
      const store = tx.objectStore("ratings");
      const request = store.getAll();
      let failure, added;
      request.onsuccess = () => {
        try {
          const fresh = mergeRows(request.result,rows);
          added = fresh.length;
          for (const row of fresh) store.add(row);
          tx.objectStore("models").put(model,"personal");
        } catch (err) { failure=err; tx.abort(); }
      };
      tx.onabort = () => reject(failure ?? tx.error);
      tx.oncomplete = () => {
        try { localStorage.setItem("chordnote.ratingChanged",String(Date.now())); } catch {}
        resolve({model,added});
      };
    });
  }


  async function download() {
    const db = await open();
    const rows = await new Promise((resolve,reject)=>{
      const request = db.transaction("ratings").objectStore("ratings").getAll();
      request.onsuccess = ()=>resolve(request.result);
      request.onerror = ()=>reject(request.error);
    });
    const file = new Blob([JSON.stringify({version:1,featureVersion:"0.7.1",rows:rows.map(enrich)})],{type:"application/json"});
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = "chord-note-feedback.json";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),10000);
  }
  return Object.freeze({key,limit,read,take,find,change,query,toggle,download,mergeRows,loadModel,importProfile});
})();
if (typeof module !== "undefined" && module.exports) module.exports = SoloFeedback;
