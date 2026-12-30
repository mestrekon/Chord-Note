"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const input = $("tab-input"), tuning = $("tuning"), select = $("scales"), suggest = $("suggest");
  const key = "bfgchord.preferences";
  const A = TabAnalysis;
  const tr = (a,b) => document.documentElement.lang === "tr" ? a : b;
  let notes, options, opened=null;
  const example = [
    "e|---------0--1--3--5--", "B|------1--------------", "G|---2-----------------",
    "D|---------------------", "A|0--------------------", "E|---------------------"
  ].join("\n");
  function label(scale) {
    return A.note(scale.root)+" "+scale.pattern.names[document.documentElement.lang];
  }
  function block(parent,tag,content) {
    const el = document.createElement(tag);
    el.textContent = content;
    parent.append(el);
    return el;
  }
  function draw() {
    const scale = options.find(s=>s.id===select.value);
    const outside = scale.outside.map(A.note).join(", ");
    $("reason").textContent = scale.pitchClasses.map(A.note).join(" · ") + "  —  " +
      (outside ? tr("En yakın eşleşme. Gam dışında kalan notalar ","Closest fit. Notes outside the scale ")+outside :
       tr("Tüm notalar uyuyor. Bu gam tek olasılık olmayabilir.","All notes fit. Other scales may fit too."));
    $("harmony").hidden = !suggest.checked;
    const list = $("chord-list");
    list.replaceChildren();
    const color = {
      seven:tr("daha dolgun bir tını","fuller harmony"),
      nine:tr("açık ve ferah","open and airy"),
      sus:tr("çözülme hissi için ana akora dön","return to the base chord for resolution"),
      six:tr("yumuşak bir renk","a softer color")
    };
    for (const chord of A.chords(notes,scale)) {
      const card = block(list,"article","");
      block(card,"h3",chord.name);
      block(card,"p",chord.tones.map(A.note).join(" · "));
      block(card,"small",tr("Ortak notalar ","Shared notes ")+chord.shared.map(A.note).join(", "));
      for (const v of chord.variants) {
        const row = block(card,"div","");
        block(row,"strong",v.name);
        block(row,"span",A.note(v.pitch)+" · "+color[v.kind]);
      }
    }
    if (!list.childElementCount) block(list,"p",tr("Bu gamda uygun üçlü bulunamadı. Diğer gamları dene.","No matching triad. Try another scale."));
  }
  function clear() {
    $("file-status").textContent="";
    playback.refresh();
    $("status").textContent = $("notice").textContent = "";
    $("result").hidden = true;
  }
  function analyze(chosen) {
    clear();
    try {
      notes = A.parse(input.value,getTuning(tuning.value).midi);
      options = A.rank(notes);
    } catch (e) {
      $("status").textContent = ({
        rows:tr("Her TAB bloğunda altı satır olmalı.","Each TAB block must have six rows."),
        syntax:tr("TAB satırlarını kontrol et. Yalnızca tel, perde ve teknik işaretleri kullan.","Check the TAB. Use only string labels, frets and technique marks."),
        fret:tr("Perdeler 0–24 arasında olmalı.","Use frets 0–24."),
        empty:tr("En az bir perde numarası gir.","Enter at least one fret.")
      })[e.message] || tr("TAB okunamadı.","Unable to read TAB.");
      return;
    }
    $("notes").textContent = notes.map(n=>A.note(n)+(Math.floor(n/12)-1)).join(" · ");
    select.replaceChildren(...options.map(s=>new Option(label(s),s.id)));
    if (options.some(s=>s.id===chosen)) select.value=chosen;
    $("result").hidden=false;
    draw();
  }
  function language(lang) {
    document.documentElement.lang=lang;
    document.title="Chord Note | "+tr("TAB analizi","TAB analysis");
    document.querySelector(".skip-link").textContent=tr("TAB’a geç","Skip to TAB");
    for (const btn of document.querySelectorAll("[data-language]"))
      btn.setAttribute("aria-pressed",String(btn.dataset.language===lang));
    const current=tuning.value;
    tuning.replaceChildren(...Tunings.map(t=>new Option(t.names[lang],t.id)));
    if(current) tuning.value=current;
    playback.language();
    fileTitle();
    editor.render();
    if (!$("result").hidden) analyze(select.value);
  }
  function count() {
    try { $("song-library-count").textContent=SavedLibrary.read(localStorage).items.length; } catch {}
  }
  for (const btn of document.querySelectorAll("[data-language]")) btn.onclick=()=>{
    language(btn.dataset.language);
    try { localStorage.setItem(key,JSON.stringify({...JSON.parse(localStorage.getItem(key)),language:btn.dataset.language})); } catch {}
  };
  const editor = createTabEditor({input,tuning,clear,tr});
  const playback = createTabPlayer(editor,tuning,tr);
  $("source-tab").placeholder=example;
  tuning.onchange=()=>{playback.stop();clear();editor.render();};
  $("demo").onclick=()=>{editor.load(example,true);analyze();};
  $("convert").onsubmit=e=>{
    e.preventDefault();
    analyze();
    if(!$("result").hidden) $("result").scrollIntoView({block:"start"});
  };
  select.onchange=suggest.onchange=()=>{
    $("notice").textContent="";
    if(!$("result").hidden) draw();
  };
  function fileTitle() {
    const button=$("quick-save");
    button.textContent=opened?tr("Üzerine kaydet","Update TAB"):tr("TAB’ı kaydet","Save TAB");
    button.title=button.textContent+" · Ctrl+S";
    $("file-name").textContent=opened?opened.title:"";
    $("save").querySelector("button").textContent=opened && $("name").value.trim()!==opened.title
      ? tr("Farklı kaydet","Save as") : button.textContent;
  }
  function storeTab(replace, target) {
    if (!$("tab-bpm").reportValidity()) return;
    const now=Date.now();
    const tab={...playback.settings(),expression:editor.expression(),body:input.value,tuningId:tuning.value,
      scaleId:select.value,label:label(options.find(s=>s.id===select.value)),suggest:suggest.checked};
    try {
      const id=replace?opened.id:crypto.randomUUID();
      const saved=replace ? SavedLibrary.updateTab(localStorage,opened,tab) :
        SavedLibrary.add(localStorage,{id,kind:"tab",title:$("name").value.trim(),createdAt:now,updatedAt:now,tab});
      opened=saved.items.find(i=>i.id===id);
      const address=new URL(location.href);
      address.searchParams.set("id",id);
      try { history.replaceState(null,"",address); } catch {}
      count();fileTitle();
      target.textContent=opened.title+tr(" kaydedildi."," saved.");
    } catch (error) {
      target.textContent=({
        duplicate:tr("Bu ad kullanılıyor. Başka bir ad gir.","Name already used. Choose another."),
        missing:tr("Bu kayıt silinmiş. Farklı bir adla kaydet.","This entry was deleted. Save under a new name."),
        conflict:tr("Kayıt başka bir sekmede değişmiş. Farklı bir adla kaydet.","Entry changed in another tab. Save under a new name.")
      })[error.code] ?? tr("Kaydedilemedi. Kayıt adını ve tarayıcı depolama alanını kontrol et.","Could not save. Check the name and browser storage.");
    }
  }
  function quickSave() {
    const target=$("file-status");
    target.textContent="";
    if($("result").hidden)analyze(select.value);
    if($("result").hidden) {target.textContent=$("status").textContent;editor.focusCell();return;}
    if(!opened) {
      $("name").focus();
      $("save").scrollIntoView({block:"center"});
      return;
    }
    storeTab(true,target);
    editor.focusCell();
    $("edit-feedback").textContent=target.textContent;
  }
  $("tab-midi").onclick=()=>{
    if (!$("tab-bpm").reportValidity()) return;
    const timing=tabTiming(editor.snapshot(),getTuning(tuning.value).midi,editor.expression());
    if (!timing.length) return;
    const data=TabMidi.encode(timing,playback.settings());
    const url=URL.createObjectURL(new Blob([data],{type:"audio/midi"}));
    const a=document.createElement("a");
    a.href=url;
    const name=$("name").value.trim() || opened?.title || "Chord-Note-TAB";
    a.download=name.replace(/[\\/:*?"<>|]/g,"_").replace(/\.mid$/i,"")+".mid";
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  $("quick-save").onclick=quickSave;
  $("name").oninput=fileTitle;
  $("save").onsubmit=e=>{
    e.preventDefault();
    storeTab(opened && $("name").value.trim()===opened.title,$("notice"));
  };
  document.addEventListener("keydown",e=>{
    if((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==="s" && !e.altKey && !e.shiftKey) {
      e.preventDefault();
      if(e.repeat)return;
      if(e.target===$("name") && !$("result").hidden)$("save").requestSubmit();
      else quickSave();
    }
  });
  for(const section of [$("convert"),$("result"),document.querySelector(".tab-player")]) {
    section.addEventListener("input",()=>{$("file-status").textContent="";});
  }
  let prefs;

  try { prefs=JSON.parse(localStorage.getItem(key)); } catch {}
  language(prefs?.language==="en"?"en":"tr");
  count();
  window.addEventListener("storage",count);
  const id=new URLSearchParams(location.search).get("id");
  if(id) {
    let item;
    try { item=SavedLibrary.read(localStorage).items.find(i=>i.kind==="tab" && i.id===id); } catch {}
    if(item) {
      tuning.value=item.tab.tuningId;
      editor.load(item.tab.body,false,item.tab.expression);
      playback.restore(item.tab);
      suggest.checked=item.tab.suggest;
      opened=item;
      $("name").value=item.title;
      fileTitle();
      analyze(item.tab.scaleId);
    } else $("status").textContent=tr("Bu tarayıcıda kayıt bulunamadı.","Entry not found in this browser.");
  }
})();
