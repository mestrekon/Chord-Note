"use strict";
(() => {
  const get = id => document.getElementById(id);
  const file = get("file"), form = get("convert"), start = get("start"), cancel = get("cancel");
  const result = get("result"), progress = get("progress"), download = get("download");
  let language = "tr", job = 0, worker, url, status = "", summary, metadata;
  const messages = {
    decoding:["Ses kanalı açılıyor…","Decoding audio…"],
    running:["Notalar çıkarılıyor…","Detecting notes…"],
    cancelled:["Dönüştürme iptal edildi.","Conversion cancelled."],
    size:["En fazla 100 MB boyutunda bir dosya seç.","Choose a file up to 100 MB."],
    duration:["En fazla 8 dakikalık bir kayıt seç.","Choose a recording up to 8 minutes."],
    decode:["Ses kanalı açılamadı. Ses içeren bir MP4, MP3 veya tarayıcının desteklediği bir AAC kaydı dene.","No readable audio track. Try an MP4 with audio, MP3 or a supported AAC file."],
    analysis:["Notalar çıkarılamadı. Başka bir kayıt dene.","Analysis failed. Try another recording."],
    empty:["Belirgin nota bulunamadı. Daha temiz bir kayıt dene.","No clear notes found. Try a cleaner recording."]
  };
  function render() {
    const en = language === "en";
    document.documentElement.lang = language;
    document.title = "Chord Note | " + (en ? "Audio" : "Ses") + " → MIDI";
    document.querySelector(".skip-link").textContent = en ? "Skip to converter" : "Dönüştürücüye geç";
    for (const btn of document.querySelectorAll("[data-language]"))
      btn.setAttribute("aria-pressed", String(btn.dataset.language === language));
    get("status").textContent = messages[status]?.[Number(en)] || "";
    get("status").classList.toggle("is-error", ["size","duration","decode","analysis","empty"].includes(status));
    if (summary) get("stats").textContent = summary.notes.length + (en ? " notes · " : " nota · ") +
      Math.floor(summary.duration / 60) + ":" + String(Math.floor(summary.duration % 60)).padStart(2,"0");
  }
  function busy(value) {
    start.disabled = value || !file.files.length;
    progress.hidden = cancel.hidden = !value;
    if (value) progress.value = 0;
  }
  function reset(message = "") {
    job++;
    metadata?.();
    worker?.terminate();
    worker = null;
    if (url) URL.revokeObjectURL(url);
    url = summary = null;
    download.removeAttribute("href");
    result.hidden = true;
    status = message;
    busy(false);
    render();
  }
  function preview({notes,duration,bytes}, name) {
    const canvas = get("roll"), ctx = canvas.getContext("2d");
    const {width,height} = canvas;
    ctx.clearRect(0,0,width,height);
    let low = 127, high = 0;
    for (const n of notes) { low = Math.min(low,n.pitch); high = Math.max(high,n.pitch); }
    const rows = Math.max(12,high-low+3), mid = (high+low)/2;
    ctx.fillStyle = "#222936";
    for (let i=0;i<rows;i++) ctx.fillRect(0,i*height/rows,width,1);
    for (let i=0;i<16;i++) ctx.fillRect(i*width/16,0,1,height);
    ctx.fillStyle = "#94d6ff";
    for (const n of notes) ctx.fillRect(n.start/duration*width,
      height*(.5+(mid-n.pitch-.4)/rows), Math.max(2,(n.end-n.start)/duration*width-1), .8*height/rows);
    url = URL.createObjectURL(new Blob([bytes],{type:"audio/midi"}));
    download.href = url;
    download.download = (name.replace(/\.[^.]*$/,"") || "Chord-Note") + ".mid";
    result.hidden = false;
    result.scrollIntoView({block:"nearest"});
  }
  function checkDuration(source) {
    return new Promise(resolve => {
      const media = new Audio(), src = URL.createObjectURL(source);
      const timeout = setTimeout(() => finish(0), 5000);
      function finish(seconds) {
        clearTimeout(timeout);
        media.onerror = media.onloadedmetadata = null;
        media.removeAttribute("src"); media.load();
        URL.revokeObjectURL(src);
        metadata = null;
        resolve(seconds);
      }
      metadata = () => finish(0);
      media.preload = "metadata";
      media.onloadedmetadata = () => finish(media.duration);
      media.onerror = metadata;
      media.src = src;
    });
  }
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const source = file.files[0];
    if (!source || start.disabled) return;
    if (source.size > 100 * 1024 * 1024) return reset("size");
    reset("decoding");
    const id = job;
    busy(true);
    try {
      const seconds = await checkDuration(source);
      if (id !== job) return;
      if (Number.isFinite(seconds) && seconds > 480) return reset("duration");
      const context = new OfflineAudioContext(1,1,12000);
      const data = await source.arrayBuffer();
      if (id !== job) return;
      const buffer = await context.decodeAudioData(data);
      if (id !== job) return;
      if (buffer.duration > 480) return reset("duration");
      const samples = new Float32Array(buffer.length);
      for (let c=0;c<buffer.numberOfChannels;c++) {
        const channel = buffer.getChannelData(c);
        for (let i=0;i<samples.length;i++) samples[i] += channel[i]/buffer.numberOfChannels;
      }
      status = "running";
      render();
      worker = new Worker("./midi-worker.js?v=1");
      worker.onerror = () => { if (id === job) reset("analysis"); };
      worker.onmessage = event => {
        if (id !== job) return;
        const data = event.data;
        if (data.progress !== undefined) { progress.value = data.progress; return; }
        worker.terminate();
        worker = null;
        if (!data.notes.length) return reset("empty");
        summary = data;
        status = "";
        busy(false);
        render();
        preview(data, source.name);
      };
      worker.postMessage({samples,poly:form.elements.mode.value === "poly"},[samples.buffer]);
    } catch { if (id === job) reset(status === "running" ? "analysis" : "decode"); }
  });
  form.addEventListener("change", () => reset());
  cancel.addEventListener("click", () => reset("cancelled"));
  const key = "bfgchord.preferences";
  try { if (JSON.parse(localStorage.getItem(key))?.language === "en") language = "en"; } catch {}
  for (const btn of document.querySelectorAll("[data-language]")) btn.addEventListener("click", () => {
    language = btn.dataset.language;
    try { localStorage.setItem(key, JSON.stringify({...JSON.parse(localStorage.getItem(key)),language})); } catch {}
    render();
  });
  function count() {
    try { get("song-library-count").textContent = SavedLibrary.read(localStorage).items.length; } catch {}
  }
  window.addEventListener("storage",count);
  count();
  reset();
})();
