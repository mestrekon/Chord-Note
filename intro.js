(() => {
  const target = document.querySelector(".brand .wordmark");
  const navigation = performance.getEntriesByType("navigation")[0]?.type;
  const internal = document.referrer && new URL(document.referrer).origin === location.origin;
  if (!target || !target.animate || location.hash || navigation === "back_forward" ||
      (internal && navigation !== "reload") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const intro = document.createElement("div");
  intro.className = "brand-intro";
  intro.setAttribute("aria-hidden", "true");
  const shade = document.createElement("div");
  shade.className = "intro-shade";
  const logo = target.cloneNode(true);
  const middle = document.createElement("span");
  middle.className = "intro-middle";
  middle.textContent = "hord";
  intro.append(shade, logo);
  document.body.append(intro);

  // Measure the compact logo before inserting the letters that fold away.
  const start = logo.getBoundingClientRect();
  const end = target.getBoundingClientRect();
  const dx = end.x + end.width / 2 - start.x - start.width / 2;
  const dy = end.y + end.height / 2 - start.y - start.height / 2;
  const scale = end.width / start.width;
  logo.lastElementChild.before(middle);
  const width = middle.getBoundingClientRect().width;
  const ease = "cubic-bezier(.65,0,.2,1)";
  const duration = 2000;
  const events = new AbortController();
  function finish() {
    events.abort();
    intro.remove();
    target.parentElement.classList.remove("entering");
  }

  middle.animate([
    { width: width + "px", opacity: 1 },
    { width: "0px", paddingRight: "0px", opacity: 0, transform: "translateY(-.15em)" }
  ], { delay: 760, duration: 440, easing: ease, fill: "forwards" });
  shade.animate([{ opacity: 1, offset: .62 }, { opacity: 0 }], { duration, fill: "forwards" });
  const flight = logo.animate([
    { opacity: 0, transform: "translateY(.1em) scale(.94)", easing: "ease-out" },
    { opacity: 1, transform: "none", offset: .16 },
    { opacity: 1, transform: "none", offset: .68, easing: ease },
    { opacity: 1, transform: "translate(" + dx + "px," + dy + "px) scale(" + scale + ")" }
  ], { duration, fill: "forwards" });
  target.parentElement.classList.add("entering");
  flight.onfinish = flight.oncancel = finish;
  for (const event of ["pointerdown", "keydown", "resize", "scroll", "pagehide"]) {
    window.addEventListener(event, finish, { signal: events.signal });
  }
})();
