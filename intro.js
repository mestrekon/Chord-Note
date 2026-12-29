(() => {
  const target = document.querySelector(".site-header .brand");
  const navigation = performance.getEntriesByType("navigation")[0]?.type;
  const internal = document.referrer && new URL(document.referrer).origin === location.origin;
  if (!target?.animate || location.hash || navigation === "back_forward" ||
      (internal && navigation !== "reload") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const intro = document.createElement("div");
  intro.className = "brand-intro";
  intro.setAttribute("aria-hidden", "true");
  const shade = document.createElement("div");
  shade.className = "intro-shade";
  const logo = document.createElement("div");
  logo.className = "brand";
  const mark = target.querySelector(".brand-mark");
  const name = target.querySelector(".wordmark");
  const icon = mark.cloneNode(true);
  const title = name.cloneNode(true);
  logo.append(icon, title);
  intro.append(shade, logo);
  document.body.append(intro);

  // The sidebar link stretches beyond the visible logo. Aim for the artwork itself.
  const left = mark.getBoundingClientRect();
  const right = name.getBoundingClientRect();
  const width = right.right - left.left;
  const zoom = Math.min(4, innerWidth * .79 / width, innerHeight * .25 / left.height);
  logo.style.setProperty("--intro-gap", (right.left - left.right) * zoom + "px");
  logo.style.setProperty("--intro-size", parseFloat(getComputedStyle(name).fontSize) * zoom + "px");
  logo.style.setProperty("--intro-mark", left.width * zoom + "px");
  const start = logo.getBoundingClientRect();
  const dx = left.left + width / 2 - start.left - start.width / 2;
  const dy = left.top + left.height / 2 - start.top - start.height / 2;
  const ease = "cubic-bezier(.65,0,.2,1)";
  const events = new AbortController();
  function finish() {
    events.abort();
    intro.remove();
    target.classList.remove("entering");
  }

  // Reuse the five strokes of the header waveform as individual equalizer bars.
  icon.querySelectorAll("path").forEach((bar, i) => {
    bar.animate([.18, 1, .42, 1].map(value => ({ transform: "scaleY(" + value + ")" })),
      { duration: 640, delay: 50 + 52 * i, easing: "ease-in-out", fill: "backwards" });
  });
  icon.animate([{ transform: "scale(.55)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }],
    { duration: 370, easing: "cubic-bezier(.2,.9,.3,1.16)" });
  title.animate([{ opacity: 0, transform: "translateX(-.3em)" }, { opacity: 1, transform: "none" }],
    { duration: 420, delay: 130, easing: "ease-out", fill: "backwards" });
  shade.animate([{ opacity: 1, transform: "scale(1)" }, { opacity: 1, offset: .58 },
    { opacity: 0, transform: "scale(1.12)" }], { duration: 1450, fill: "forwards" });
  const flight = logo.animate([
    { transform: "none" },
    { transform: "translate(" + dx + "px," + dy + "px) scale(" + width / start.width + ")" }
  ], { delay: 850, duration: 600, easing: ease, fill: "forwards" });
  target.classList.add("entering");
  flight.onfinish = flight.oncancel = finish;
  for (const event of ["pointerdown", "keydown", "resize", "scroll", "pagehide"]) {
    window.addEventListener(event, finish, { signal: events.signal });
  }
})();
