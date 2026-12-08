// Звуки: всё синтезируется в браузере (Web Audio), ничего не загружается.
// «Живые обои» — фоновый шум сцены (дождь, лес, океан), «Игры» — короткие эффекты.
// Громкость настраивается в панели «Звуки» (кнопка 🔊 вверху).
(() => {
  const KEY = "tishina-sound";
  const state = { master: 0.8, ambient: 0.35, games: 0.7, muted: false };
  try { Object.assign(state, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };
  const $ = (id) => document.getElementById(id);
  const curve = (v) => v * v;
  let ctx, master, amb, gam, noiseBuf, sceneKey = null, sceneName = "", layer = null;

  function init() {
    if (ctx) return ctx;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); amb = ctx.createGain(); gam = ctx.createGain();
    amb.connect(master); gam.connect(master); master.connect(ctx.destination);
    master.gain.value = state.muted ? 0 : curve(state.master);
    amb.gain.value = curve(state.ambient); gam.gain.value = curve(state.games);
    const len = ctx.sampleRate * 4; noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0426;
      d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.25;
    }
    return ctx;
  }
  function volumes() {
    if (!ctx) return;
    const t = ctx.currentTime;
    master.gain.setTargetAtTime(state.muted ? 0 : curve(state.master), t, 0.05);
    amb.gain.setTargetAtTime(curve(state.ambient), t, 0.15);
    gam.gain.setTargetAtTime(curve(state.games), t, 0.05);
  }
  function wake() {
    try {
      init(); if (ctx.state === "suspended") ctx.resume();
      if (!layer && sceneKey) scene(sceneKey, sceneName);
    } catch {}
  }

  /* --- кирпичики --- */
  const noise = () => { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.start(0, Math.random() * 3); return s; };
  const filt = (type, f, q = 0.7) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
  const gain = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  function lfo(f, depth, param) { const o = ctx.createOscillator(), g = gain(depth); o.frequency.value = f; o.connect(g).connect(param); o.start(); return o; }
  function tone(dest, f, at, dur, type = "sine", vol = 0.2, to) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, at);
    if (to) o.frequency.exponentialRampToValueAtTime(to, at + dur);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + Math.min(0.015, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(dest); o.start(at); o.stop(at + dur + 0.03);
  }

  /* --- звуки живых обоев: у каждой сцены свой характер --- */
  const panned = (out, p) => { const n = ctx.createStereoPanner(); n.pan.value = p; n.connect(out); return n; };
  const rnd = (a, b) => a + Math.random() * (b - a);

  const builders = {
    // Дождь: ровный шум, глухой гул крыши, журчание водостока и капли, стекающие с крыш.
    rain(out) {
      const a = noise(), b = noise(), c = noise(), g2 = gain(0.3), g3 = gain(0.05);
      a.connect(filt("highpass", 600)).connect(filt("lowpass", 7500)).connect(gain(0.5)).connect(out);
      b.connect(filt("lowpass", 1100)).connect(g2).connect(out);
      c.connect(filt("bandpass", 1700, 5)).connect(g3).connect(out);
      const l = [lfo(0.11, 0.07, g2.gain), lfo(0.23, 0.03, g3.gain)];
      let alive = true, timer;
      const drip = () => {
        const t = ctx.currentTime, p = panned(out, rnd(-0.8, 0.8)), f = rnd(900, 2600), v = rnd(0.08, 0.17);
        tone(p, f, t, 0.1, "sine", v, f * 1.7);                       // капля: быстрый подъём тона
        tone(p, f * 1.5, t + 0.1 + Math.random() * 0.05, 0.08, "sine", v * 0.4, f * 2.3); // отзвук
      };
      const next = () => {
        if (!alive) return;
        const k = Math.random() < 0.3 ? 2 + ((Math.random() * 2) | 0) : 1;
        for (let i = 0; i < k; i++) setTimeout(() => alive && drip(), i * rnd(120, 320));
        timer = setTimeout(next, rnd(350, 1700));
      };
      timer = setTimeout(next, 600);
      return () => { alive = false; clearTimeout(timer); [a, b, c, ...l].forEach((x) => x.stop()); };
    },

    // Лес: ветер в листве и разные птицы — щебет, трели, песня и кукушка.
    forest(out) {
      const n = noise(), bp = filt("bandpass", 550, 0.6), g = gain(0.3), lv = noise(), lg = gain(0.03);
      n.connect(bp).connect(g).connect(out);
      lv.connect(filt("highpass", 3500)).connect(lg).connect(out);
      const l = [lfo(0.07, 0.18, g.gain), lfo(0.05, 200, bp.frequency), lfo(0.09, 0.025, lg.gain)];
      const birds = [
        (o, t) => { const f = rnd(2200, 4000), k = 2 + ((Math.random() * 3) | 0); for (let i = 0; i < k; i++) tone(o, f * (1 + i * 0.02), t + i * 0.14, 0.09, "sine", 0.1, f * rnd(1.25, 1.65)); },
        (o, t) => { let at = t; const k = 5 + ((Math.random() * 5) | 0); for (let i = 0; i < k; i++) { const f = rnd(2000, 4200), d = rnd(0.07, 0.19); tone(o, f, at, d, "sine", 0.09, f * rnd(0.7, 1.6)); at += d + rnd(0.03, 0.09); } },
        (o, t) => { const f = rnd(2900, 3800), k = 9 + ((Math.random() * 6) | 0); for (let i = 0; i < k; i++) tone(o, f + (i % 2 ? 260 : -120), t + i * 0.05, 0.04, "sine", 0.07); },
        (o, t) => { const f = rnd(520, 580); tone(o, f * 1.12, t, 0.22, "sine", 0.16, f * 1.1); tone(o, f, t + 0.32, 0.3, "sine", 0.16, f * 0.97); },
      ];
      let alive = true, timer;
      const next = () => {
        if (!alive) return;
        const r = Math.random(), i = r < 0.35 ? 0 : r < 0.65 ? 1 : r < 0.87 ? 2 : 3;
        birds[i](panned(out, rnd(-0.85, 0.85)), ctx.currentTime);
        timer = setTimeout(next, rnd(900, 3800));
      };
      timer = setTimeout(next, 1000);
      return () => { alive = false; clearTimeout(timer); [n, lv, ...l].forEach((x) => x.stop()); };
    },

    // Море: волны накатывают, шипит пена, потом откат; две волны идут вразнобой слева и справа.
    ocean(out) {
      const stops = [], bed = noise();
      bed.connect(filt("lowpass", 500)).connect(gain(0.07)).connect(out);
      stops.push(() => bed.stop());
      let alive = true; const timers = [];
      const layer = (side, startDelay) => {
        const p = panned(out, side), body = noise(), foam = noise();
        const bf = filt("lowpass", 300), bg = gain(0.0001), ff = filt("highpass", 2200), fg = gain(0.0001);
        body.connect(bf).connect(bg).connect(p);
        foam.connect(ff).connect(filt("lowpass", 9000)).connect(fg).connect(p);
        stops.push(() => { body.stop(); foam.stop(); });
        const wave = () => {
          if (!alive) return;
          const t = ctx.currentTime, rise = rnd(2.8, 4.4), fall = rnd(3.5, 6), peak = rnd(0.55, 0.95);
          bg.gain.cancelScheduledValues(t); bf.frequency.cancelScheduledValues(t); fg.gain.cancelScheduledValues(t);
          bg.gain.setValueAtTime(0.0001, t); bg.gain.linearRampToValueAtTime(peak * 0.7, t + rise); bg.gain.exponentialRampToValueAtTime(0.0001, t + rise + fall);
          bf.frequency.setValueAtTime(300, t); bf.frequency.linearRampToValueAtTime(rnd(1100, 1600), t + rise); bf.frequency.exponentialRampToValueAtTime(350, t + rise + fall);
          fg.gain.setValueAtTime(0.0001, t); fg.gain.setValueAtTime(0.0001, t + rise * 0.6); fg.gain.linearRampToValueAtTime(peak * 0.3, t + rise + 0.15); fg.gain.exponentialRampToValueAtTime(0.0001, t + rise + fall * 0.85);
          timers.push(setTimeout(wave, (rise + fall + rnd(0.8, 3)) * 1000));
        };
        timers.push(setTimeout(wave, startDelay));
      };
      layer(-0.35, 300); layer(0.35, 4200);
      return () => { alive = false; timers.forEach(clearTimeout); stops.forEach((f) => f()); };
    },
  };
  function scene(key, name) {
    sceneKey = key; if (name) sceneName = name;
    if ($("mixScene")) $("mixScene").textContent = sceneName ? "· " + sceneName.toLowerCase() : "";
    if (!ctx) return;
    const t = ctx.currentTime;
    if (layer) { const old = layer; old.out.gain.setTargetAtTime(0, t, 0.5); setTimeout(() => old.stop(), 2600); layer = null; }
    if (!builders[key]) return;
    const out = ctx.createGain(); out.gain.value = 0; out.connect(amb);
    const stop = builders[key](out);
    out.gain.setTargetAtTime(1, t, 0.8);
    layer = { out, stop: () => { stop(); out.disconnect(); } };
  }

  /* --- звуки игр --- */
  const sfx = {
    pop(size = 50) {
      const t = ctx.currentTime, s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = noiseBuf; g.gain.setValueAtTime(1.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      s.connect(filt("bandpass", 3400 - size * 20 + Math.random() * 600, 0.8)).connect(g).connect(gam);
      s.start(t, Math.random() * 3, 0.12);
      const f = 720 - size * 5; tone(gam, f * 1.6, t, 0.09, "sine", 0.3, f * 0.5);
    },
    flip() { tone(gam, 520, ctx.currentTime, 0.06, "triangle", 0.14, 380); },
    match() { const t = ctx.currentTime; tone(gam, 784, t, 0.35, "sine", 0.18); tone(gam, 1175, t + 0.09, 0.45, "sine", 0.16); },
    miss() { tone(gam, 230, ctx.currentTime, 0.2, "sine", 0.16, 150); },
    place(p) { const t = ctx.currentTime; p === "X" ? tone(gam, 430, t, 0.09, "triangle", 0.2, 300) : tone(gam, 300, t, 0.11, "sine", 0.2, 220); },
    win() {
      const t = ctx.currentTime;
      [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(gam, f, t + i * 0.12, 0.5, "triangle", 0.16); tone(gam, f * 2, t + i * 0.12 + 0.05, 0.3, "sine", 0.05); });
      for (let i = 0; i < 6; i++) tone(gam, 2400 + Math.random() * 1800, t + 0.5 + i * 0.07, 0.18, "sine", 0.05);
    },
    lose() { const t = ctx.currentTime; [392, 330, 262].forEach((f, i) => tone(gam, f, t + i * 0.16, 0.3, "sine", 0.16)); },
    draw() { const t = ctx.currentTime; tone(gam, 440, t, 0.2, "sine", 0.14); tone(gam, 440, t + 0.22, 0.25, "sine", 0.12); },
  };
  function play(name, arg) {
    try { init(); if (ctx.state === "suspended") ctx.resume(); sfx[name]?.(arg); } catch {}
  }

  /* --- панель «Звуки» --- */
  const mixer = $("mixer"), btn = $("mixerBtn");
  [["mixMaster", "master"], ["mixAmbient", "ambient"], ["mixGames", "games"]].forEach(([id, k]) => {
    const el = $(id), out = $(id + "Val");
    el.value = state[k]; out.textContent = Math.round(state[k] * 100) + "%";
    el.addEventListener("input", () => {
      state[k] = Number(el.value); out.textContent = Math.round(state[k] * 100) + "%";
      save(); wake(); volumes();
    });
    if (k === "games") el.addEventListener("change", () => play("match"));
  });
  function paintMute() {
    btn.textContent = state.muted ? "🔇" : "🔊";
    $("mixMute").textContent = state.muted ? "Включить звук" : "Выключить всё";
  }
  $("mixMute").addEventListener("click", () => { state.muted = !state.muted; save(); wake(); volumes(); paintMute(); });
  $("mixTest").addEventListener("click", () => play("pop", 40));
  const toggle = (on) => { mixer.classList.toggle("on", on ?? !mixer.classList.contains("on")); btn.setAttribute("aria-pressed", String(mixer.classList.contains("on"))); };
  btn.addEventListener("click", () => { wake(); toggle(); });
  $("mixerClose").addEventListener("click", () => toggle(false));
  $("mixOpen")?.addEventListener("click", () => { wake(); toggle(true); });
  paintMute();

  // Браузеры разрешают звук только после касания страницы — запускаем фон при первом действии.
  const unlock = () => { wake(); if (ctx && ctx.state === "running") ["pointerdown", "keydown"].forEach((e) => removeEventListener(e, unlock, true)); };
  ["pointerdown", "keydown"].forEach((e) => addEventListener(e, unlock, true));

  window.Sound = { state, scene, play, toggle };
})();
