"use strict";
(() => {
  const find = id => document.getElementById(id);
  for (const link of document.querySelectorAll(".jump-links a")) {
    link.addEventListener("click", () => {
      const panel=find(link.hash.slice(1));
      if (panel?.tagName==="DETAILS") panel.open=true;
    });
  }
  if (!find("audio-controls")) return;
  const sync = () => {
    const tr=document.documentElement.lang==="tr";
    const pitches=find("pitch-classes").textContent.trim();
    const chord=find("chord-name").textContent.trim();
    find("now-chord").textContent=chord || (pitches && pitches!=="—" ? pitches : tr?"Gitar klavyesi":"Fretboard");
    find("now-tone").textContent=find("guitar-tone").selectedOptions[0]?.textContent || "";
    for(const id of ["audio-play","audio-stop","audio-mute"]) find(id).title=find(id).textContent.trim();
  };
  const observer = new MutationObserver(sync);
  for (const id of ["pitch-classes","chord-name","guitar-tone","audio-mute-label"]) {
    observer.observe(find(id),{childList:true,characterData:true,subtree:true});
  }
  find("guitar-tone").addEventListener("change",sync);
  sync();
})();
