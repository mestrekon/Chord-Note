"use strict";

// Versioned browser-local music library. Store bounded data, never executable
// candidates or HTML. Re-read before each write to preserve other-tab changes.
const SavedLibrary = (() => {
  const key = "bfgchord.library.v1";
  const limit = 100;
  const maxLength = 1500000;
  class LibraryError extends Error {
    constructor(code) { super(code); this.name = "LibraryError"; this.code = code; }
  }
  const fail = code => { throw new LibraryError(code); };
  const text = (value, max, allowEmpty = false) => typeof value === "string" && value.length <= max && (allowEmpty || value.trim().length > 0);

  function snapshot(value) {
    if (!value || !Array.isArray(value.selection) || value.selection.length !== 6 || !Array.from(value.selection).every(fret => fret === null || Number.isInteger(fret) && fret >= 0 && fret <= 24)) fail("format");
    if (!text(value.tuningId, 40) || !text(value.chordId, 500) || !text(value.label, 300)) fail("format");
    if (value.contextId !== null && !text(value.contextId, 100)) fail("format");
    if (!["sharp", "flat"].includes(value.accidental)) fail("format");
    return { selection: [...value.selection], tuningId: value.tuningId, chordId: value.chordId,
      contextId: value.contextId, accidental: value.accidental, label: value.label };
  }

  // Store the performed phrase, not a seed. MIDI and backing are derived
  // from the saved frets and tunings when the viewer opens.
  function soloSnapshot(solo, stepCount) {
    if (!solo || ![4,6,8,10,12].includes(solo.bars) || stepCount > solo.bars ||
        !["melodic","flowing","rhythmic"].includes(solo.id) ||
        !Number.isInteger(solo.bpm) || solo.bpm < 40 || solo.bpm > 200 ||
        !text(solo.tuningId,40) || !["sharp","flat"].includes(solo.accidental) ||
        !["slow","medium","fast"].includes(solo.speed) || typeof solo.backing !== "boolean" ||
        !Array.isArray(solo.genres) || solo.genres.length > 8 ||
        !solo.genres.every(id => ["Rock","Blues","Jazz","Metal","Pop","Funk","Flamenco","Folk"].includes(id)) ||
        !Array.isArray(solo.events) || solo.events.length > solo.bars * 16) fail("format");
    let tick = 0;
    const events = [];
    for (const entry of solo.events) {
      if (!entry) fail("format");
      const {durationTicks, stringNumber, fret, technique, fromFret, accent} = entry;
      const unit = solo.speed === "fast" ? 2 : 1;
      if (!Number.isFinite(durationTicks) || durationTicks <= 0 ||
          !Number.isInteger(durationTicks * unit) || tick % 8 + durationTicks > 8) fail("format");
      const event = { tick, bar: Math.floor(tick/8), durationTicks, stringNumber, fret };
      if (fret === null) {
        if (stringNumber !== null || technique !== undefined) fail("format");
      } else {
        if (!Number.isInteger(stringNumber) || stringNumber < 1 || stringNumber > 6 ||
            !Number.isInteger(fret) || fret < 0 || fret > 24) fail("format");
        if (technique !== undefined) {
          if (!["hammer","pull","slide","bend","mute","vibrato"].includes(technique) ||
              !Number.isInteger(fromFret) || fromFret < 0 || fromFret > 24) fail("format");
          event.technique = technique;
          event.fromFret = fromFret;
        }
        if (entry.delayMs !== undefined) {
          if (!Number.isInteger(entry.delayMs) || entry.delayMs<0 || entry.delayMs>11) fail("format");
          event.delayMs = entry.delayMs;
        }
        if (accent !== undefined) {
          if (!Number.isFinite(accent) || accent <= 0 || accent > 2) fail("format");
          event.accent = accent;
        }
      }
      events.push(event);
      tick += durationTicks;
    }
    if (tick !== solo.bars * 8 || !events.some(e => e.fret !== null)) fail("format");
    if (solo.mood !== undefined && !["neutral","melancholy","aggressive","romantic","energetic"].includes(solo.mood)) fail("format");
    if (solo.tone !== undefined && !["steel","nylon","drive","dist","bass","synth"].includes(solo.tone)) fail("format");
    return { ...(solo.tone ? {tone:solo.tone} : {}), ...(solo.mood ? {mood:solo.mood} : {}), id:solo.id, bars:solo.bars, bpm:solo.bpm, tuningId:solo.tuningId, accidental:solo.accidental,
      speed:solo.speed, genres:[...solo.genres], backing:solo.backing, events };
  }

  function tabExpression(value) {
    if (value === undefined) return {};
    if (!Array.isArray(value) || value.length > 12000) fail("format");
    return {expression:value.map(entry=>{
      if (!Array.isArray(entry) || ![4,5].includes(entry.length)) fail("format");
      const [row,col,duration,technique,slide]=entry;
      if (!Number.isInteger(row) || row<0 || row>5 || !Number.isInteger(col) || col<0 || col>=12000 ||
          ![1,2,4,8,16,32].includes(duration) ||
          !["","slide","hammer","pull","mute","bend","vibrato"].includes(technique)) fail("format");
      if(entry.length===5 && (technique!=="slide" || ![25,50,75,95].includes(slide))) fail("format");
      return entry.slice();
    })};
  }

  function item(value) {
    if (!value || !text(value.id, 100) || !/^[a-zA-Z0-9_-]+$/.test(value.id)) fail("format");
    if (!["chord", "progression", "solo", "tab"].includes(value.kind) || !text(value.title, 80)) fail("format");
    if (!Number.isSafeInteger(value.createdAt) || value.createdAt < 0 || !Number.isSafeInteger(value.updatedAt) || value.updatedAt < value.createdAt) fail("format");
    if (value.kind === "tab") {
      const tab = value.tab;
      if (!tab || !text(tab.body,12000) || !text(tab.tuningId,40) || !text(tab.scaleId,80) ||
          !text(tab.label,120) || typeof tab.suggest !== "boolean") fail("format");
      return { id:value.id, kind:"tab", title:value.title.trim(), createdAt:value.createdAt,
        updatedAt:value.updatedAt, steps:[], keyId:null, tab:{body:tab.body, tuningId:tab.tuningId,
          scaleId:tab.scaleId, label:tab.label, suggest:tab.suggest,
          ...tabExpression(tab.expression),
          ...(Number.isInteger(tab.bpm) && tab.bpm>=40 && tab.bpm<=200 ? {bpm:tab.bpm} : {}),
          ...(["steel","nylon","drive","dist","bass","synth"].includes(tab.tone) ? {tone:tab.tone} : {})} };
    }
    if (!Array.isArray(value.steps) || value.steps.length < 1 || value.steps.length > 16 || value.kind === "chord" && value.steps.length !== 1) fail("format");
    if (value.keyId !== null && (typeof value.keyId !== "string" || !/^(?:[0-9]|1[01]):(?:major|minor)$/.test(value.keyId))) fail("format");
    const record = { id: value.id, kind: value.kind, title: value.title.trim(), createdAt: value.createdAt,
      updatedAt: value.updatedAt, steps: Array.from(value.steps, snapshot), keyId: value.keyId };
    if (record.kind === "solo") record.solo = soloSnapshot(value.solo, record.steps.length);
    if (value.source !== undefined) {
      if (!value.source || !text(value.source.file, 180)) fail("format");
      const source = { file: value.source.file, url: null };
      if (value.source.url !== null) {
        if (!text(value.source.url, 500)) fail("format");
        let url;
        try { url = new URL(value.source.url); } catch { fail("format"); }
        if (url.protocol !== "https:" || url.username || url.password || url.port || !["open.spotify.com", "www.youtube.com", "music.youtube.com"].includes(url.hostname)) fail("format");
        source.url = url.href;
      }
      record.source = source;
    }
    return record;
  }

  function normalize(items) {
    if (!Array.isArray(items) || items.length > limit) fail("limit");
    const clean = Array.from(items, item);
    if (new Set(clean.map(entry => entry.id)).size !== clean.length) fail("format");
    return clean;
  }

  function read(storage) {
    let raw;
    try { raw = storage.getItem(key); } catch { return { items: [], error: "read" }; }
    if (raw === null) return { items: [], error: null };
    try {
      if (typeof raw !== "string" || raw.length > maxLength) fail("format");
      const parsed = JSON.parse(raw);
      if (parsed?.version !== 1) fail("format");
      return { items: normalize(parsed.items), error: null };
    } catch { return { items: [], error: "format" }; }
  }

  function commit(storage, update) {
    const latest = read(storage);
    if (latest.error) fail(latest.error);
    const clean = normalize(update(latest.items));
    const raw = JSON.stringify({ version: 1, items: clean });
    if (raw.length > maxLength) fail("space");
    try { storage.setItem(key, raw); } catch { fail("write"); }
    return { items: clean, error: null };
  }

  function uniqueTitle(items, title, kind, exceptId = null) {
    if (!text(title, 80)) fail("title");
    if (items.some(entry => entry.id !== exceptId && entry.kind === kind && entry.title.toLowerCase() === title.trim().toLowerCase())) fail("duplicate");
  }

  function add(storage, value) {
    const record = item(value);
    return commit(storage, items => {
      if (items.length >= limit) fail("limit");
      if (items.some(entry => entry.id === record.id)) fail("duplicate");
      uniqueTitle(items, record.title, record.kind);
      return [...items, record];
    });
  }

  // Re-read before replacing a TAB so a stale editor cannot erase a newer revision.
  function updateTab(storage, original, tab, now = Date.now()) {
    return commit(storage, items => {
      const index = items.findIndex(entry => entry.kind === "tab" && entry.id === original.id);
      if (index < 0) fail("missing");
      const current = items[index];
      if (current.updatedAt !== original.updatedAt || JSON.stringify(current.tab) !== JSON.stringify(original.tab)) fail("conflict");
      items[index] = { ...current, tab, updatedAt: Math.max(now, current.updatedAt + 1) };
      return items;
    });
  }

  function rename(storage, id, title, now = Date.now()) {
    return commit(storage, items => {
      const found = items.find(entry => entry.id === id);
      if (!found) fail("missing");
      uniqueTitle(items, title, found.kind, id);
      return items.map(entry => entry.id === id ? { ...entry, title: title.trim(), updatedAt: Math.max(now, entry.createdAt) } : entry);
    });
  }

  function remove(storage, id) {
    let removed;
    const result = commit(storage, items => {
      removed = items.find(entry => entry.id === id);
      if (!removed) fail("missing");
      return items.filter(entry => entry.id !== id);
    });
    return { ...result, removed };
  }

  return Object.freeze({ key, limit, read, add, updateTab, rename, remove, snapshot, LibraryError });
})();

if (typeof module !== "undefined" && module.exports) module.exports = SavedLibrary;
