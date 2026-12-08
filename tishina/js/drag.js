// Перенос плавающих блоков (плеер VK, панель «Звуки»): тяни за заголовок.
// Позиция запоминается; двойной клик по заголовку — вернуть на место.
(() => {
  document.querySelectorAll("[data-drag]").forEach((dock) => {
    const head = dock.querySelector("[data-handle]");
    const KEY = dock.dataset.drag;
    const moved = () => dock.style.left !== "";

    function place(x, y) {
      const w = dock.offsetWidth || 360;
      x = Math.min(innerWidth - 90, Math.max(90 - w, x));
      y = Math.min(innerHeight - 56, Math.max(8, y));
      Object.assign(dock.style, { left: x + "px", top: y + "px", right: "auto", bottom: "auto" });
    }
    const save = () => {
      const r = dock.getBoundingClientRect();
      try { localStorage.setItem(KEY, JSON.stringify({ x: r.left, y: r.top })); } catch {}
    };
    try { const p = JSON.parse(localStorage.getItem(KEY) || "null"); if (p) place(p.x, p.y); } catch {}

    head.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button")) return;
      const r = dock.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
      head.setPointerCapture(e.pointerId);
      dock.classList.add("dragging");
      const move = (ev) => place(ev.clientX - dx, ev.clientY - dy);
      const up = () => {
        head.removeEventListener("pointermove", move);
        head.removeEventListener("pointerup", up);
        head.removeEventListener("pointercancel", up);
        dock.classList.remove("dragging"); save();
      };
      head.addEventListener("pointermove", move);
      head.addEventListener("pointerup", up);
      head.addEventListener("pointercancel", up);
    });
    head.addEventListener("dblclick", (e) => {
      if (e.target.closest("button")) return;
      ["left", "top", "right", "bottom"].forEach((p) => dock.style.removeProperty(p));
      try { localStorage.removeItem(KEY); } catch {}
    });
    addEventListener("resize", () => { if (moved()) { const r = dock.getBoundingClientRect(); place(r.left, r.top); } });
  });
})();
