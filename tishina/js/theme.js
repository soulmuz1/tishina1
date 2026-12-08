// Цветовые темы: ночная, лавандовая, голубая, тёплая. Выбор запоминается.
// Цвета — CSS-переменные с анимацией (@property), поэтому смена идёт плавным перетеканием.
(() => {
  const KEY = "tishina-theme";
  const names = { night: "Ночная", lavender: "Лавандовая", blue: "Голубая", warm: "Тёплая" };
  const root = document.documentElement;
  const sw = [...document.querySelectorAll(".swatch")];

  function paint(t) {
    sw.forEach((b) => { const on = b.dataset.theme === t; b.setAttribute("aria-checked", String(on)); b.tabIndex = on ? 0 : -1; });
  }
  function set(t, user) {
    if (!names[t]) t = "night";
    root.dataset.theme = t; paint(t);
    if (!user) return;
    try { localStorage.setItem(KEY, t); } catch {}
    window.showToast?.(`Тема: ${names[t]}`);
  }
  sw.forEach((b) => b.addEventListener("click", () => set(b.dataset.theme, true)));
  sw[0]?.parentElement.addEventListener("keydown", (e) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const i = sw.findIndex((b) => b.getAttribute("aria-checked") === "true");
    const next = sw[(i + d + sw.length) % sw.length];
    set(next.dataset.theme, true); next.focus();
  });
  set(root.dataset.theme || "night", false);
})();
