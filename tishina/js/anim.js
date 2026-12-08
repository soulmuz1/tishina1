// Анимации: буквы заголовка, световое пятно под курсором, «дыхание» обложки во время музыки.
(() => {
  const h1 = document.querySelector(".hero h1");
  if (h1) {
    const text = h1.textContent;
    h1.setAttribute("aria-label", text); h1.textContent = "";
    [...text].forEach((ch, i) => {
      const s = document.createElement("span");
      s.className = "ch"; s.setAttribute("aria-hidden", "true"); s.textContent = ch;
      s.style.setProperty("--d", (0.25 + i * 0.08).toFixed(2) + "s");
      h1.append(s);
    });
  }
  document.addEventListener("pointermove", (e) => {
    const t = e.target.closest?.(".panel, .game-card");
    if (!t) return;
    const r = t.getBoundingClientRect();
    t.style.setProperty("--mx", e.clientX - r.left + "px");
    t.style.setProperty("--my", e.clientY - r.top + "px");
  }, { passive: true });
  const audio = document.getElementById("audio"), panel = document.querySelector(".music-panel");
  const sync = () => panel.classList.toggle("playing", !audio.paused);
  ["play", "pause", "ended", "emptied"].forEach((ev) => audio.addEventListener(ev, sync));
})();
