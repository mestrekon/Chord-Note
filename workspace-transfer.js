"use strict";

// An explicit, tab-session handoff. This never writes to the saved library and
// never stores generated audio or solos. Callers restore musical IDs atomically.
const WorkspaceTransfer = ((library) => {
  const key = "bfgchord.solo-session.v1";
  function normalize(value) {
    if (!value || value.version !== 1 || !Array.isArray(value.steps) || value.steps.length > 16) throw new RangeError("format");
    if (typeof value.tuningId !== "string" || value.tuningId.length > 40 || !value.tuningId) throw new RangeError("format");
    if (!Number.isInteger(value.bpm) || value.bpm < 40 || value.bpm > 200) throw new RangeError("format");
    if (value.keyId !== null && (typeof value.keyId !== "string" || !/^(?:[0-9]|1[01]):(?:major|minor)$/.test(value.keyId))) throw new RangeError("format");
    if (value.scaleId !== null && (typeof value.scaleId !== "string" || !/^(?:[0-9]|1[01]):[a-zA-Z0-9]+$/.test(value.scaleId) || value.scaleId.length > 80)) throw new RangeError("format");
    return {version:1,steps:Array.from(value.steps,library.snapshot),tuningId:value.tuningId,bpm:value.bpm,keyId:value.keyId,scaleId:value.scaleId};
  }
  function read(storage) {
    let raw;
    try { raw=storage.getItem(key); } catch { return {value:null,error:"read"}; }
    if(raw===null)return {value:null,error:null};
    try {if(typeof raw!=="string"||raw.length>100000)throw new RangeError("format");return {value:normalize(JSON.parse(raw)),error:null};}
    catch {return {value:null,error:"format"};}
  }
  function save(storage,value) {
    const clean=normalize(value), raw=JSON.stringify(clean);
    if(raw.length>100000)throw new RangeError("format");
    storage.setItem(key,raw);
    return clean;
  }
  return Object.freeze({key,read,save,normalize});
})(typeof module !== "undefined" && module.exports ? require("./library.js") : SavedLibrary);
if (typeof module !== "undefined" && module.exports) module.exports = WorkspaceTransfer;
