// Вкладки и мини-игры. Музыка не прерывается: плеер остаётся на странице.
(() => {
  const $ = (id) => document.getElementById(id);
  const views = { home: $("viewHome"), games: $("viewGames"), diary: $("viewDiary") };
  const fromHash = () => (views[location.hash.slice(1)] ? location.hash.slice(1) : "home");
  const tabs = [...document.querySelectorAll(".tab")];
  const grid = $("gameGrid"), panel = $("gamePanel"), stage = $("gameStage");
  let current = null, cleanup = null;
  const score = { w: 0, l: 0, d: 0 };
  const api = { stat: (t) => ($("gameStat").textContent = t), hint: (t) => ($("gameHint").textContent = t) };
  let celeTimer;
  function clearCelebrate() { clearTimeout(celeTimer); panel.querySelector(".celebrate")?.remove(); }
  function celebrate(title, sub) {
    clearCelebrate();
    const o = el("div", "celebrate"); o.setAttribute("aria-hidden", "true");
    const colors = ["#ffd9a8", "#cfeaff", "#b7f0dc", "#f0b4ff", "#fff3a8", "#ff9fb2"];
    for (let i = 0; i < 70; i++) {
      const c = el("i", "confetti"), s = 6 + Math.random() * 7;
      Object.assign(c.style, { left: Math.random() * 100 + "%", width: s + "px", height: s * (0.4 + Math.random() * 0.8) + "px", background: colors[i % colors.length], animationDuration: 2.4 + Math.random() * 2 + "s", animationDelay: Math.random() * 0.6 + "s" });
      c.style.setProperty("--dx", Math.random() * 160 - 80 + "px"); c.style.setProperty("--rot", 360 + Math.random() * 720 + "deg");
      o.append(c);
    }
    const b = el("div", "cele-banner"), t = el("b"), s = el("span");
    t.textContent = title; s.textContent = sub; b.append(el("em"), t, s); b.firstChild.textContent = "🎉";
    o.append(b); panel.append(o);
    celeTimer = setTimeout(clearCelebrate, 4600);
  }
  const el = (tag, cls) => Object.assign(document.createElement(tag), { className: cls || "" });

  const games = {
    memory: { title: "Мемори", start() {
      const icons = ["🌙", "🌲", "🌊", "🔥", "☁️", "🍃", "⭐", "🦋"];
      const deck = [...icons, ...icons].sort(() => Math.random() - 0.5);
      let first = null, lock = false, moves = 0, found = 0, timer;
      api.stat("Ходы: 0"); api.hint("Найди все пары");
      const box = el("div", "mem-grid");
      deck.forEach((sym, idx) => {
        const c = el("button", "mem-card"); c.type = "button"; c.setAttribute("aria-label", "Карточка");
        c.textContent = sym; c.style.setProperty("--i", idx);
        c.addEventListener("click", () => {
          if (lock || c.classList.contains("open")) return;
          c.classList.add("open"); window.Sound?.play("flip");
          if (!first) { first = c; return; }
          api.stat(`Ходы: ${++moves}`);
          if (first.textContent === c.textContent) {
            first.classList.add("done"); c.classList.add("done"); first = null; window.Sound?.play("match");
            if (++found === icons.length) {
              api.hint(`Готово за ${moves} ходов! 🎉`);
              setTimeout(() => box.classList.add("all"), 350);
              setTimeout(() => { celebrate("Все пары найдены!", `Ходов: ${moves}`); window.Sound?.play("win"); }, 700);
            }
          } else {
            lock = true; window.Sound?.play("miss");
            timer = setTimeout(() => { first.classList.remove("open"); c.classList.remove("open"); first = null; lock = false; }, 800);
          }
        });
        box.append(c);
      });
      stage.append(box);
      return () => clearTimeout(timer);
    } },

    bubbles: { title: "Пузырьки", start() {
      let n = 0, sound = true;
      api.stat("Лопнуло: 0"); api.hint("Лопай пузырьки и дыши ровно");
      const box = el("div", "bubble-box");
      const snd = el("button", "pill bubble-sound"); snd.type = "button"; snd.textContent = "🔊 Звук";
      snd.addEventListener("click", () => { sound = !sound; snd.textContent = sound ? "🔊 Звук" : "🔇 Без звука"; });
      box.append(snd); stage.append(box);

      const popSound = (size) => { if (sound) window.Sound?.play("pop", size); };
      // Лопание: кольцо ударной волны и брызги.
      function burst(x, y, s) {
        const o = el("div", "burst"); o.style.left = x + "px"; o.style.top = y + "px"; o.style.setProperty("--s", s + "px");
        o.append(el("i", "ring"));
        for (let k = 0; k < 11; k++) {
          const d = el("i", "drop"), a = (k / 11) * 6.283 + Math.random() * 0.5, r = s * (0.65 + Math.random() * 0.7), z = 2 + Math.random() * 3;
          d.style.setProperty("--dx", Math.cos(a) * r + "px"); d.style.setProperty("--dy", Math.sin(a) * r + "px");
          d.style.width = d.style.height = z + "px"; o.append(d);
        }
        box.append(o); setTimeout(() => o.remove(), 700);
      }
      const spawn = () => {
        const b = el("button", "bubble"), s = 30 + Math.random() * 50;
        b.type = "button"; b.setAttribute("aria-label", "Пузырёк");
        Object.assign(b.style, { width: s + "px", height: s + "px", left: Math.random() * Math.max(10, box.clientWidth - s) + "px" });
        b.style.setProperty("--rise", 6 + Math.random() * 5 + "s");
        b.style.setProperty("--wd", -Math.random() * 3 + "s");
        b.style.setProperty("--sway", (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 22));
        b.style.setProperty("--hue", Math.floor(Math.random() * 360) + "deg");
        b.addEventListener("click", () => {
          const r = b.getBoundingClientRect(), br = box.getBoundingClientRect();
          burst(r.left - br.left + r.width / 2, r.top - br.top + r.height / 2, r.width);
          popSound(r.width); b.remove(); api.stat(`Лопнуло: ${++n}`);
        });
        b.addEventListener("animationend", (e) => { if (e.animationName === "bubble-rise") b.remove(); });
        box.append(b);
      };
      for (let i = 0; i < 4; i++) setTimeout(spawn, i * 150);
      const t = setInterval(spawn, 600);
      return () => clearInterval(t);
    } },

    tictactoe: { title: "Крестики-нолики", start() {
      const L = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
      const bd = Array(9).fill(""); let over = false, busy = false, timer;
      const stat = () => api.stat(`Побед ${score.w} · Поражений ${score.l} · Ничьих ${score.d}`);
      stat(); api.hint("Ты — ✕, ходишь первым");
      const box = el("div", "ttt-grid");
      const cells = bd.map((_, i) => { const c = el("button", "ttt-cell"); c.type = "button"; c.setAttribute("aria-label", `Клетка ${i + 1}`); c.addEventListener("click", () => play(i)); box.append(c); return c; });
      const winLine = (p) => L.find((l) => l.every((i) => bd[i] === p));
      const win = (p) => !!winLine(p);
      const set = (i, p) => { window.Sound?.play("place", p); bd[i] = p; cells[i].textContent = p === "X" ? "✕" : "◯"; cells[i].classList.add("p" + p); };
      const result = () => win("X") ? "w" : win("O") ? "l" : bd.every(Boolean) ? "d" : null;
      const finish = (r) => {
        over = true; score[r]++; setTimeout(() => window.Sound?.play(r === "w" ? "win" : r === "l" ? "lose" : "draw"), 250); stat(); api.hint({ w: "Ты победил! 🎉", l: "Победил компьютер", d: "Ничья" }[r]);
        if (r === "w") { winLine("X").forEach((i, k) => { cells[i].style.animationDelay = k * 0.12 + "s"; cells[i].classList.add("win"); }); setTimeout(() => celebrate("Победа!", "Ты обыграл компьютер"), 450); }
        if (r === "l") winLine("O").forEach((i) => cells[i].classList.add("lose"));
      };
      const ai = () => {
        const free = bd.map((v, i) => (v ? null : i)).filter((i) => i !== null);
        const pick = (p) => free.find((i) => { bd[i] = p; const w = win(p); bd[i] = ""; return w; });
        return pick("O") ?? pick("X") ?? (bd[4] ? undefined : 4) ?? free[Math.floor(Math.random() * free.length)];
      };
      function play(i) {
        if (over || busy || bd[i]) return;
        set(i, "X");
        let r = result(); if (r) return finish(r);
        busy = true;
        timer = setTimeout(() => { set(ai(), "O"); busy = false; r = result(); if (r) finish(r); }, 380);
      }
      stage.append(box);
      return () => clearTimeout(timer);
    } },
  };

  // Плавная смена блоков: старый уходит, затем появляется новый.
  function makeSwapper() {
    let tok = 0, last = null;
    return {
      cancel(...els) { tok++; els.forEach((e) => e.classList.remove("leaving")); last = null; },
      run(out, inn, done) {
        last?.classList.remove("leaving");
        const my = ++tok; last = out; out.classList.add("leaving");
        setTimeout(() => {
          if (my !== tok) return;
          out.classList.remove("leaving"); out.hidden = true; inn.hidden = false; last = null; done?.();
        }, 380);
      },
    };
  }
  const gameSw = makeSwapper(), viewSw = makeSwapper();
  const fresh = (e) => { e.classList.remove("fresh"); void e.offsetWidth; e.classList.add("fresh"); };

  function closeGame(instant) {
    clearCelebrate(); cleanup?.(); cleanup = null; current = null;
    if (instant || panel.hidden) { gameSw.cancel(grid, panel); stage.replaceChildren(); panel.hidden = true; grid.hidden = false; return; }
    gameSw.run(panel, grid, () => stage.replaceChildren());
  }
  function openGame(key) {
    clearCelebrate(); cleanup?.(); cleanup = null; api.stat(""); api.hint("");
    current = key; $("gameTitle").textContent = games[key].title;
    const begin = () => { stage.replaceChildren(); fresh(stage); cleanup = games[key].start(); };
    if (panel.hidden) gameSw.run(grid, panel, begin); else begin();
  }
  document.querySelectorAll(".game-card").forEach((c) => c.addEventListener("click", () => openGame(c.dataset.game)));
  $("gameBack").addEventListener("click", () => closeGame());
  $("gameRestart").addEventListener("click", () => current && openGame(current));

  // Скользящая подсветка активной вкладки.
  const tabsNav = document.querySelector(".tabs"), glider = document.querySelector(".tab-glider");
  function updateGlider() {
    const a = document.querySelector(".tab.active");
    if (!a || !glider) return;
    glider.style.setProperty("--gx", a.offsetLeft + "px"); glider.style.setProperty("--gw", a.offsetWidth + "px");
  }
  function setTabs(name) {
    tabs.forEach((t) => { const on = t.dataset.view === name; t.classList.toggle("active", on); t.setAttribute("aria-selected", String(on)); });
    updateGlider();
  }

  let swapping = false, want = null, shown = "home";
  function show(name, updateHash = true, instant = false) {
    if (!views[name]) name = "home";
    if (swapping) { want = name; return; }
    if (name !== "games") closeGame(true);
    setTabs(name);
    if (updateHash) history.replaceState(null, "", name === "home" ? location.pathname + location.search : "#" + name);
    if (name === shown) return;
    if (instant) { Object.entries(views).forEach(([k, v]) => (v.hidden = k !== name)); shown = name; return; }
    swapping = true; scrollTo({ top: 0, behavior: "smooth" });
    viewSw.run(views[shown], views[name], () => {
      shown = name; swapping = false;
      const w = want; want = null;
      if (w && w !== shown) show(w);
    });
  }
  tabs.forEach((t) => t.addEventListener("click", () => show(t.dataset.view)));
  addEventListener("hashchange", () => show(fromHash(), false));
  addEventListener("resize", updateGlider);
  document.fonts?.ready.then(updateGlider);
  show(fromHash(), false, true);
  requestAnimationFrame(() => tabsNav.classList.add("ready"));
})();
