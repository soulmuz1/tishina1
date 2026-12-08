// Закладка-ленточка: ОДНА цельная лента. Это цепочка точек с упругими связями (метод Верле),
// которая рисуется единым контуром. Страница тянет ленту за собой, хвост упруго раскачивается.
(() => {
  const svg = document.getElementById("ribbon"), book = document.getElementById("book");
  if (!svg || !book) return;
  const shadow = svg.querySelector(".rib-shadow"), base = svg.querySelector(".rib-base"), sheen = svg.querySelector(".rib-sheen");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const SEG = 9, W = 17, KMAX = 0.14, FRAMES = 60;
  let pts = [], inside = 0, raf = 0, pull = null, last = 0, acc = 0;

  function build() {
    const pad = parseFloat(getComputedStyle(book).paddingTop) || 22;
    const bh = book.clientHeight || 710;
    inside = bh - pad * 2;                              // длина по страницам
    const L = inside + pad + 44;                         // ещё до края книги и хвост наружу
    const n = Math.max(8, Math.round(L / SEG)) + 1, seg = L / (n - 1);
    pts = Array.from({ length: n }, (_, i) => {
      const y = i * seg, t = Math.min(1, Math.max(0, (y - (inside - 50)) / 50));
      return { x: 0, y, px: 0, py: y, ry: y, k: KMAX * (1 - t), tw: 0 }; // k: насколько лента зажата между страницами
    });
    pts.seg = seg;
    draw();
  }

  function stepOnce() {
    const n = pts.length, seg = pts.seg, damp = 0.95, g = 0.9;
    let f = 0;
    if (pull) { f = -pull.dir * 1.0 * Math.sin(Math.PI * (pull.f / FRAMES)); if (++pull.f >= FRAMES) pull = null; }
    for (let i = 1; i < n; i++) {
      const p = pts[i], vx = (p.x - p.px) * damp, vy = (p.y - p.py) * damp, free = 1 - p.k / KMAX;
      p.px = p.x; p.py = p.y;
      p.x += vx - p.k * p.x + (p.k > 0 ? f : f * 0.05);
      p.y += vy - p.k * (p.y - p.ry) + g * free;
    }
    for (let it = 0; it < 12; it++) {
      for (let i = 1; i < n; i++) {
        const a = pts[i - 1], b = pts[i];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, diff = (d - seg) / d;
        if (i === 1) { b.x -= dx * diff; b.y -= dy * diff; }
        else { a.x += dx * diff * 0.5; a.y += dy * diff * 0.5; b.x -= dx * diff * 0.5; b.y -= dy * diff * 0.5; }
      }
    }
    for (let i = 1; i < n; i++) { const p = pts[i]; p.tw += (Math.min(1, Math.abs(p.x - p.px) * 0.25) - p.tw) * 0.25; } // «скручивание» ленты
  }

  const f1 = (v) => v.toFixed(1);
  function draw() {
    const n = pts.length, L = [], R = [], C = [];
    let tw = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], p = pts[i];
      let tx = b.x - a.x, ty = b.y - a.y; const d = Math.hypot(tx, ty) || 1; tx /= d; ty /= d;
      const w = (W * (1 - 0.12 * (i / (n - 1))) * (1 - 0.38 * p.tw)) / 2;
      L.push(`${f1(p.x - ty * w)} ${f1(p.y + tx * w)}`); R.push(`${f1(p.x + ty * w)} ${f1(p.y - tx * w)}`);
      C.push(`${f1(p.x - ty * w * 0.25)} ${f1(p.y + tx * w * 0.25)}`); tw += p.tw;
    }
    const e = pts[n - 1], q = pts[n - 2];
    let tx = e.x - q.x, ty = e.y - q.y; const d = Math.hypot(tx, ty) || 1; tx /= d; ty /= d;
    const notch = `${f1(e.x - tx * 13)} ${f1(e.y - ty * 13)}`;                 // ласточкин хвост
    const outline = `M${L.join("L")}L${notch}L${R.reverse().join("L")}Z`;
    base.setAttribute("d", outline); shadow.setAttribute("d", outline);
    sheen.setAttribute("d", `M${C.slice(0, -2).join("L")}`);
    sheen.style.strokeOpacity = (0.36 + 0.3 * (tw / n) * 4).toFixed(2);
  }
  const moving = () => pts.some((p) => Math.abs(p.x) > 0.04 || Math.abs(p.x - p.px) > 0.02 || Math.abs(p.y - p.py) > 0.02);

  function loop(t) {
    raf = 0;
    if (!last) last = t;
    acc += Math.min(4, (t - last) / 16.667); last = t;
    while (acc >= 1) { stepOnce(); acc -= 1; }
    draw();
    if (pull || moving()) raf = requestAnimationFrame(loop); else { last = 0; acc = 0; }
  }
  window.Ribbon = {
    pull(dir) {
      if (reduce.matches) return;
      pull = { dir: dir > 0 ? 1 : -1, f: 0 };
      if (!raf) { last = 0; acc = 0; raf = requestAnimationFrame(loop); }
    },
  };
  build();
  new ResizeObserver(() => { if (!raf) build(); }).observe(book);
})();
