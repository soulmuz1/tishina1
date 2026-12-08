// Живые обои: видео сцены из media/*.mp4 (если файл есть) или встроенная анимация на canvas.
(() => {
  const cv = document.getElementById("live"), ctx = cv.getContext("2d");
  const video = document.getElementById("ambientVideo");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W, H, kind = "rain", parts = [], raf, userVideo = false;
  const rnd = (a, b) => a + Math.random() * (b - a);

  function seed() {
    const n = kind === "rain" ? Math.round(W / 7) : kind === "forest" ? 45 : 70;
    parts = Array.from({ length: n }, () => ({ x: rnd(0, W), y: rnd(0, H), v: rnd(.5, 1), r: rnd(.5, 1), p: rnd(0, 6.28) }));
  }
  function resize() {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = cv.width = innerWidth * d; H = cv.height = innerHeight * d; seed();
  }

  const draw = {
    rain() {
      const k = W / 1400;
      ctx.strokeStyle = "rgba(190,215,235,.38)"; ctx.lineWidth = Math.max(1, 1.2 * k);
      ctx.beginPath();
      for (const p of parts) {
        const L = 24 * p.v * k;
        ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - L * .25, p.y + L);
        p.y += 17 * p.v * k; p.x -= 4 * p.v * k;
        if (p.y > H) { p.y = -30; p.x = rnd(0, W + 200); }
      }
      ctx.stroke();
    },
    forest(t) {
      for (let i = 0; i < 3; i++) {
        const x = W * (.2 + .3 * i) + Math.sin(t / 9000 + i) * W * .12, y = H * (.55 + .1 * i);
        const g = ctx.createRadialGradient(x, y, 0, x, y, W * .35);
        g.addColorStop(0, "rgba(200,225,215,.11)"); g.addColorStop(1, "rgba(200,225,215,0)");
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      }
      ctx.shadowColor = "#ffe9a0"; ctx.shadowBlur = 12;
      for (const p of parts) {
        p.x += Math.sin(t / 1800 + p.p) * .4 * p.v; p.y -= .25 * p.v; if (p.y < 0) p.y = H;
        ctx.fillStyle = `rgba(255,240,170,${.35 + .35 * Math.sin(t / 700 + p.p)})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, 1.4 * p.r * W / 1400 + .8, 0, 6.28); ctx.fill();
      }
      ctx.shadowBlur = 0;
    },
    ocean(t) {
      for (let i = 0; i < 4; i++) {
        ctx.beginPath(); ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += W / 60) ctx.lineTo(x, H * (.68 + i * .07) + Math.sin(x / W * 6 + t / (1400 - i * 150) + i * 2) * H * .018);
        ctx.lineTo(W, H); ctx.fillStyle = `rgba(${60 + i * 15},${110 + i * 18},${140 + i * 15},.15)`; ctx.fill();
      }
      for (const p of parts) {
        ctx.fillStyle = `rgba(255,255,255,${Math.max(0, Math.sin(t / 500 + p.p)) * .4})`;
        ctx.fillRect(p.x, H * (.62 + p.v * .33), 2 * p.r, 1.5);
      }
    }
  };

  function frame(t) { ctx.clearRect(0, 0, W, H); draw[kind](t); raf = requestAnimationFrame(frame); }
  function run() {
    cancelAnimationFrame(raf);
    if (!calm && !document.hidden && !cv.classList.contains("off")) raf = requestAnimationFrame(frame);
  }
  function useCanvas(on) { cv.classList.toggle("off", !on); video.classList.toggle("scene-video", !on); run(); }

  window.Live = {
    set(key, src) {
      kind = draw[key] ? key : "rain"; seed(); ctx.clearRect(0, 0, W, H);
      if (userVideo) return;
      if (!src) { video.removeAttribute("src"); useCanvas(true); return; }
      video.onerror = () => { video.removeAttribute("src"); useCanvas(true); };
      video.oncanplay = () => useCanvas(false);
      video.src = src; video.play().catch(() => {});
    },
    userVideo() { userVideo = true; useCanvas(false); }
  };

  addEventListener("resize", resize);
  document.addEventListener("visibilitychange", run);
  resize(); run();
})();
