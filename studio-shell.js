"use strict";
(() => {
  const find = id => document.getElementById(id);
  for (const link of document.querySelectorAll(".jump-links a")) {
    link.addEventListener("click", () => {
      const panel=find(link.hash.slice(1));
      if (panel?.tagName==="DETAILS") panel.open=true;
    });
  }
  // The sticky cover darkens in proportion to the area hidden by the sheet.
  const cover = document.querySelector("main > :is(.intro, .song-intro)");
  const foreground = document.querySelector(".guide-fold");
  if (cover && foreground) {
    let frame = 0, previous = "";
    function shadeCover() {
      frame = 0;
      const bounds = cover.getBoundingClientRect();
      const overlap = bounds.bottom - foreground.getBoundingClientRect().top;
      const fraction = Math.max(0, Math.min(1, overlap / (bounds.height || 1)));
      const shade = fraction.toFixed(3);
      if (shade !== previous) {
        cover.style.setProperty("--shade", shade);
        previous = shade;
      }
    }
    function updateCover() {
      if (!frame) frame = requestAnimationFrame(shadeCover);
    }
    window.addEventListener("scroll", updateCover, {passive:true});
    window.addEventListener("pageshow", updateCover);
    window.addEventListener("resize", updateCover);
    new ResizeObserver(updateCover).observe(cover);
    shadeCover();
  }
  if (!find("audio-controls")) return;
  const sync = () => {
    const tr=document.documentElement.lang==="tr";
    const pitches=find("pitch-classes").textContent.trim();
    const chord=find("chord-name").textContent.trim();
    find("now-chord").textContent=chord || (pitches && pitches!=="â€”" ? pitches : tr?"Gitar klavyesi":"Fretboard");
    find("now-tone").textContent=find("guitar-tone").selectedOptions[0]?.textContent || "";
    for(const id of ["audio-play","audio-stop"]) find(id).title=find(id).textContent.trim();
  };
  const observer = new MutationObserver(sync);
  for (const id of ["pitch-classes","chord-name","guitar-tone"]) {
    observer.observe(find(id),{childList:true,characterData:true,subtree:true});
  }
  find("guitar-tone").addEventListener("change",sync);
  sync();
})();
