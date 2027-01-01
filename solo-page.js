"use strict";

const soloPageCopy = {
  tr: {
    quickGenre:"Hazır dizi · Tür", quickStart:"Hemen üç solo üret", restoreDraft:"Dizime dön",
    quickHint:"Akorlar ve tempo türe göre değişir. Kendi dizin korunur.", preview:"Geçici dizi",
    toneLabel:"Gitar türü", saveTitle:"Soloyu kaydet", name:"Solo adı", cancel:"Vazgeç", save:"Kaydet",
    savedSolo:name=>"“"+name+"” kaydedildi. Kaydedilenler → Sololar bölümünden açabilirsin.",
    duplicate:"Bu adda bir solo var. Başka bir ad seç.", limit:"Kitaplık dolu. Önce bir kayıt sil.", write:"Kaydedilemedi. Tarayıcının depolama iznini ve boş alanı kontrol et.",
    title:"Kendi solo atölyen.", eyebrow:"AKORLARINA YENİ BİR SES", intro:"Akor dizini yanında getir. Üç farklı fikri dinle, TAB üzerinde incele ve gitarda dene.",
    pageTitle:"Chord Note | Solo atölyesi", version:"Solo atölyesi", saved:"Kaydedilenler", skip:"Solo üretimine geç", source:"Akor dizisi", back:"Gitar çalışma alanına dön", song:"Şarkı analizi",
    savedSequence:"Kaydedilmiş bir dizi seç", load:"Diziyi kullan", tuning:"Solo gitarının akordu", volume:"Ses düzeyi", choose:"Bir kayıt seç", none:"Kayıtlı progresyon yok", tooLong:"12 akordan uzun",
    sourceHint:"Ana sayfadan aktardığın dizi veya burada seçtiğin kayıt kullanılır. Eşlik, her akorun kendi kayıtlı seslerini korur. Kayıtlı kitaplığın değiştirilmez.",
    draft:n=>`${n} akor · bu sekmedeki çalışma kopyası. Kaydedilmiş dizileri aşağıdan seçebilirsin.`, empty:"Henüz çalışma dizisi yok. Ana sayfada oluştur veya aşağıdan kaydedilmiş bir dizi seç.", loaded:name=>`“${name}” çalışma kopyasına yüklendi.`,
    transferError:"Geçici çalışma kopyası okunamadı veya saklanamadı. Tarayıcı depolama iznini kontrol et; kaydedilmiş kitaplığın değiştirilmedi.", unavailable:"Dizinin akordu veya akor yorumu geri yüklenemedi. Mevcut çalışma değiştirilmedi.", libraryError:"Kayıtlı kitaplık okunamadı. Mevcut verinin üzerine yazılmadı.", footer:"Merakla tasarlandı. Müzikle gelişiyor."
  },
  en: {
    quickGenre:"Quick start · Genre", quickStart:"Generate three solos", restoreDraft:"Return to my sequence",
    quickHint:"Chords and tempo follow the genre. Your working sequence stays intact.", preview:"Temporary sequence",
    toneLabel:"Guitar type", saveTitle:"Save solo", name:"Solo name", cancel:"Cancel", save:"Save",
    savedSolo:name=>"Saved “"+name+"”. Open it under Saved library → Solos.",
    duplicate:"A solo already has this name. Choose another.", limit:"Library full. Remove an entry first.", write:"Could not save. Check browser storage permissions and free space.",
    title:"Your own solo workshop.", eyebrow:"A NEW VOICE FOR YOUR CHORDS", intro:"Bring your chord sequence. Listen to three ideas, explore their TAB, and try them on your guitar.",
    pageTitle:"Chord Note | Solo workshop", version:"Solo workshop", saved:"Saved library", skip:"Skip to solo generation", source:"Chord sequence", back:"Return to guitar workspace", song:"Song analysis",
    savedSequence:"Choose a saved sequence", load:"Use sequence", tuning:"Solo guitar tuning", volume:"Volume", choose:"Choose an entry", none:"No saved progressions", tooLong:"More than 12 chords",
    sourceHint:"Use the sequence transferred from the workspace or an entry selected here. Backing keeps each chord's captured pitches. Your saved library is not modified.",
    draft:n=>`${n} chords · working copy in this tab. You can select saved sequences below.`, empty:"No working sequence yet. Build one on the main page or choose a saved sequence below.", loaded:name=>`“${name}” loaded into the working copy.`,
    transferError:"The temporary working copy could not be read or saved. Check browser storage permission; your saved library was not modified.", unavailable:"The tuning or chord interpretation could not be restored. Your current work was not replaced.", libraryError:"The saved library could not be read. Existing data was not overwritten.", footer:"Built with curiosity. Shaped by music."
  }
};
const soloSessionStorage = {getItem:key=>sessionStorage.getItem(key),setItem:(key,value)=>sessionStorage.setItem(key,value)};
const soloLibraryStorage = {getItem:key=>localStorage.getItem(key), setItem:(key,value)=>localStorage.setItem(key,value)};
let soloPreferences = {};
try {soloPreferences=JSON.parse(localStorage.getItem("bfgchord.preferences"))??{};} catch {}
const soloPageState = {
  language:["tr","en"].includes(soloPreferences.language)?soloPreferences.language:"tr",
  accidental:["sharp","flat"].includes(soloPreferences.accidental)?soloPreferences.accidental:"sharp",
  volume:Number.isFinite(soloPreferences.audioVolume)&&soloPreferences.audioVolume>=0&&soloPreferences.audioVolume<=1?soloPreferences.audioVolume:.5,
  muted:typeof soloPreferences.audioMuted==="boolean"?soloPreferences.audioMuted:false,
  draft:{version:1,steps:[],tuningId:Tunings.some(tuning=>tuning.id===soloPreferences.tuningId)?soloPreferences.tuningId:"standard",bpm:Number.isInteger(soloPreferences.progressionTempo)&&soloPreferences.progressionTempo>=40&&soloPreferences.progressionTempo<=200?soloPreferences.progressionTempo:90,keyId:null,scaleId:null},
  entries:[], message:null
};
const pageUI = Object.fromEntries(["draft-summary","library-count","library-select","library-load","tuning","page-notice","volume","volume-value"].map(id=>[id,document.querySelector(`#solo-${id}`)]));
const pageText = (key,...args) => typeof soloPageCopy[soloPageState.language][key]==="function"?soloPageCopy[soloPageState.language][key](...args):soloPageCopy[soloPageState.language][key];
let soloController = null;
function restoreSoloDraft(value) {
  const draft=WorkspaceTransfer.normalize(value);
  getTuning(draft.tuningId);
  if(draft.scaleId!==null&&!ScaleAnalyzer.scales.some(scale=>scale.id===draft.scaleId))throw new Error("scale");
  // Validate every step before replacing the current working copy.
  draft.steps.forEach(restoreChordSnapshot);
  return draft;
}
const transferred=WorkspaceTransfer.read(soloSessionStorage);
if(transferred.error)soloPageState.message={key:"transferError"};
else if(transferred.value){try{soloPageState.draft=restoreSoloDraft(transferred.value);}catch{soloPageState.message={key:"unavailable"};}}

function setPageMessage(key,...args) {soloPageState.message={key,args};renderPageMessage();}
function renderPageMessage() {
  const message=soloPageState.message;
  pageUI["page-notice"].textContent=message?pageText(message.key,...(message.args??[])):"";
  pageUI["page-notice"].classList.toggle("is-error",Boolean(message&&message.key!=="loaded"));
}
function persistSoloDraft() {
  try {WorkspaceTransfer.save(soloSessionStorage,soloPageState.draft);return true;}
  catch {setPageMessage("transferError");return false;}
}
function saveSoloPreferences(patch) {
  try {const latest=JSON.parse(localStorage.getItem("bfgchord.preferences"))??{};localStorage.setItem("bfgchord.preferences",JSON.stringify({...latest,...patch}));}catch{}
}
function loadSoloLibrary() {
  const previous=pageUI["library-select"].value,library=SavedLibrary.read(soloLibraryStorage);
  soloPageState.entries=library.items.filter(item=>item.kind==="progression");
  pageUI["library-count"].textContent=library.error?"—":library.items.length;
  pageUI["library-select"].replaceChildren();
  const empty=document.createElement("option");empty.value="";empty.textContent=pageText(soloPageState.entries.length?"choose":"none");pageUI["library-select"].append(empty);
  soloPageState.entries.forEach(item=>{
    const option=document.createElement("option");option.value=item.id;option.disabled=item.steps.length>12;
    option.textContent=`${item.title} · ${item.steps.length}${item.steps.length>12?` · ${pageText("tooLong")}`:""}`;
    pageUI["library-select"].append(option);
  });
  pageUI["library-select"].value=soloPageState.entries.some(item=>item.id===previous&&item.steps.length<=12)?previous:"";
  pageUI["library-load"].disabled=!pageUI["library-select"].value;
  if(library.error)setPageMessage("libraryError");
}
const quickStyles = {
  Rock:["drive",108,"9:aeolian","Am F C G","Am Em F G"],
  Blues:["drive",84,"9:dorian","A7 D7 E7 A7","A7 D7 A7 E7"],
  Metal:["dist",126,"4:aeolian","Em C D Em","Em G Am Bm"],
  Jazz:["nylon",92,"0:ionian","Dm7 G7 Cmaj7 Am7","Cmaj7 Am7 Dm7 G7"],
  Pop:["steel",100,"7:ionian","G D Em C","Em C G D"],
  Funk:["drive",112,"4:dorian","Em7 A7 Em7 D","Em7 D A7 Em7"],
  Flamenco:["nylon",116,"4:phrygian","Am G F E","Dm Am F E"],
  Folk:["steel",98,"2:ionian","D G A D","D Bm G A"]
};
const quickVoicings = {
  Am:"x02210", F:"133211", C:"x32010", G:"320003", Em:"022000", D:"xx0232",
  A7:"x02020", D7:"xx0212", E7:"020100", Bm:"x24432", Dm7:"xx0211", G7:"320001",
  Cmaj7:"x32000", Am7:"x02010", Em7:"022030", E:"022100", Dm:"xx0231", A:"x02220"
};
const quickPicker=document.querySelector("#quick-style");
const restoreButton=document.querySelector("#quick-restore");
let quickDraft=null, lastPattern="", previousTone=null;
for(const genre of Object.keys(quickStyles)) quickPicker.add(new Option(genre,genre));
function activeDraft(){return quickDraft ?? soloPageState.draft;}
function quickChord(name){
  const selection=[...quickVoicings[name]].reverse().map(c=>c==="x"?null:Number(c));
  const notes=getSelectedNotes(selection);
  const options=ChordAnalyzer.analyze(notes).candidates;
  const chord=options.find(c=>ChordAnalyzer.formatName(c,"sharp")===name) ?? options[0];
  return captureChordSnapshot(selection,chord,"standard",soloPageState.accidental);
}
document.querySelector("#quick-start").addEventListener("click",()=>{
  const genre=quickPicker.value;
  const [tone,bpm,scaleId,a,b]=quickStyles[genre];
  const pattern=lastPattern===a?b:lastPattern===b?a:Math.random()<.5?a:b;
  const steps=pattern.split(" ").map(quickChord);
  quickDraft={...soloPageState.draft,bpm,scaleId,keyId:null,steps};
  lastPattern=pattern;
  restoreButton.hidden=false;
  const picker=document.querySelector("#guitar-tone");
  if (previousTone===null) previousTone=picker.value;
  if (picker.value!=="bass") {
    picker.value=tone;
    picker.dispatchEvent(new Event("change"));
  }
  soloPageState.message=null;
  renderSoloPage();
  soloController.quick(genre);
  document.querySelector("#solo-results").scrollIntoView({block:"start"});
});
function endQuickStart(){
  quickDraft=null;
  restoreButton.hidden=true;
  if(previousTone!==null){
    const picker=document.querySelector("#guitar-tone");
    picker.value=previousTone;
    picker.dispatchEvent(new Event("change"));
    previousTone=null;
  }
}
restoreButton.addEventListener("click",()=>{
  endQuickStart();
  soloController.quick(null);
  renderSoloPage();
});

function renderSoloPage() {
  document.documentElement.lang=soloPageState.language;toneBank.update();document.title=pageText("pageTitle");
  document.querySelectorAll("[data-page-copy]").forEach(el=>{el.textContent=pageText(el.dataset.pageCopy);});
  document.querySelectorAll("[data-language]").forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.language===soloPageState.language)));
  document.querySelector("#song-page-link").title=pageText("song");document.querySelector("#song-page-link").setAttribute("aria-label",pageText("song"));
  document.querySelector("#solo-page-link").title=pageText("version");document.querySelector("#solo-page-link").setAttribute("aria-label",pageText("version"));
  pageUI["draft-summary"].textContent=quickDraft?pageText("preview")+" · "+quickDraft.steps.map(s=>s.label).join(" → "):pageText(soloPageState.draft.steps.length?"draft":"empty",soloPageState.draft.steps.length);
  pageUI.tuning.replaceChildren(...Tunings.map(tuning=>{const option=document.createElement("option");option.value=tuning.id;option.textContent=tuning.names[soloPageState.language];return option;}));
  pageUI.tuning.value=soloPageState.draft.tuningId;
  pageUI.volume.value=Math.round(soloPageState.volume*100);pageUI["volume-value"].textContent=`${pageUI.volume.value}%`;
  loadSoloLibrary();renderPageMessage();soloController?.refresh();
}
const saveDialog = document.querySelector("#save-solo-dialog");
const soloName = document.querySelector("#solo-name");
const saveError = document.querySelector("#solo-save-error");
let pendingSolo = null;
function openSoloSave(solo, label) {
  const {steps,keyId} = activeDraft();
  pendingSolo = {kind:"solo", steps, keyId, solo};
  const chords = steps.map(step => step.label).join(" → ");
  document.querySelector("#solo-preview").textContent = [label, chords, solo.bpm+" BPM", ...solo.genres].join(" · ");
  soloName.value = (label+" · "+chords).slice(0,80);
  saveError.textContent = "";
  saveDialog.showModal();
  soloName.select();
}
saveDialog.querySelector('[type="button"]').addEventListener("click", () => saveDialog.close());
saveDialog.addEventListener("close", () => {pendingSolo = null;});
saveDialog.querySelector("form").addEventListener("submit", event => {
  event.preventDefault();
  const title = soloName.value.trim();
  if (!title) {saveError.textContent = pageText("name");soloName.focus();return;}
  const now = Date.now();
  try {
    SavedLibrary.add(soloLibraryStorage, {...pendingSolo, id:crypto.randomUUID(), title, createdAt:now, updatedAt:now});
  } catch (error) {
    saveError.textContent = pageText(["duplicate","limit"].includes(error.code) ? error.code : "write");
    soloName.focus();
    return;
  }
  const card = document.querySelector('[data-solo-play="'+pendingSolo.solo.id+'"]').closest("article");
  const confirmation = document.createElement("a");
  confirmation.href = "./?from=solo&view=solos#saved-library";
  confirmation.className = "library-source-link";
  confirmation.textContent = pageText("savedSolo",title);
  card.querySelector(".library-source-link")?.remove();
  card.querySelector(".solo-card-heading").after(confirmation);
  saveDialog.close();
  loadSoloLibrary();
  confirmation.focus({preventScroll:true});
});
const toneBank = GuitarTones.bind(document.querySelector("#guitar-tone"), document.querySelector("#tone-status"), () => soloController.stop());
soloController=SoloWorkspace.create({
  prepare:toneBank.prepare,
  onSave:openSoloSave,
  host:document.querySelector("#solo-workshop"),
  getSnapshot() {
    const entries=activeDraft().steps.map(restoreChordSnapshot);
    const analysis=ProgressionAnalyzer.analyze(entries.map(entry=>({root:entry.chord.root,tones:entry.chord.template.tones,pitchClasses:entry.pitchClasses})));
    const key=analysis.candidates.find(key=>key.id===activeDraft().keyId)??analysis.candidates[0];
    return {
      steps:entries.map(entry=>({root:entry.chord.root,pitchClasses:[...entry.pitchClasses],notes:getSelectedNotes(entry.selection,soloPageState.accidental,entry.tuningId),label:ChordAnalyzer.formatName(entry.chord,soloPageState.accidental)})),
      tuning:getTuning(soloPageState.draft.tuningId),language:soloPageState.language,accidental:soloPageState.accidental,bpm:activeDraft().bpm,muted:soloPageState.muted,volume:soloPageState.volume,
      suggestedScaleId:activeDraft().scaleId??`${key?.root??0}:${key?.mode==="minor"?"aeolian":"ionian"}`
    };
  },
  beforePlay(){},
  onTempo(bpm){if(quickDraft){quickDraft.bpm=bpm;return;}soloPageState.draft.bpm=bpm;persistSoloDraft();saveSoloPreferences({progressionTempo:bpm});},
  onMute(){soloPageState.muted=!soloPageState.muted;saveSoloPreferences({audioMuted:soloPageState.muted});}
});
pageUI["library-select"].addEventListener("change",()=>{pageUI["library-load"].disabled=!pageUI["library-select"].value;});
pageUI["library-load"].addEventListener("click",()=>{
  const latest=SavedLibrary.read(soloLibraryStorage),item=latest.items.find(item=>item.id===pageUI["library-select"].value&&item.kind==="progression"&&item.steps.length<=12);
  if(!item){setPageMessage("libraryError");loadSoloLibrary();return;}
  try {
    const draft=restoreSoloDraft({...soloPageState.draft,steps:item.steps,keyId:item.keyId,scaleId:null});
    soloController.stop();endQuickStart();soloPageState.draft=draft;if(persistSoloDraft())setPageMessage("loaded",item.title);renderSoloPage();
  }catch{setPageMessage("unavailable");}
});
pageUI.tuning.addEventListener("change",()=>{soloController.stop();soloPageState.draft.tuningId=getTuning(pageUI.tuning.value).id;persistSoloDraft();saveSoloPreferences({tuningId:soloPageState.draft.tuningId});renderSoloPage();});
pageUI.volume.addEventListener("input",()=>{soloPageState.volume=Number(pageUI.volume.value)/100;pageUI["volume-value"].textContent=`${pageUI.volume.value}%`;soloController.syncAudio();});
pageUI.volume.addEventListener("change",()=>saveSoloPreferences({audioVolume:soloPageState.volume}));
document.querySelectorAll("[data-language]").forEach(button=>button.addEventListener("click",()=>{soloPageState.language=button.dataset.language;saveSoloPreferences({language:soloPageState.language});renderSoloPage();}));
document.addEventListener("visibilitychange",()=>{if(document.hidden)soloController.stop();});
window.addEventListener("pagehide",()=>soloController.dispose());
window.addEventListener("pageshow",()=>loadSoloLibrary());
window.addEventListener("storage",event=>{
  if(event.key===SavedLibrary.key||event.key===null)loadSoloLibrary();
  if(event.key==="bfgchord.preferences"||event.key===null){
    try{const prefs=JSON.parse(localStorage.getItem("bfgchord.preferences"));if(typeof prefs?.audioMuted==="boolean")soloPageState.muted=prefs.audioMuted;if(Number.isFinite(prefs?.audioVolume)&&prefs.audioVolume>=0&&prefs.audioVolume<=1)soloPageState.volume=prefs.audioVolume;}catch{}
    pageUI.volume.value=Math.round(soloPageState.volume*100);pageUI["volume-value"].textContent=`${pageUI.volume.value}%`;soloController.syncAudio();
  }
});
renderSoloPage();
