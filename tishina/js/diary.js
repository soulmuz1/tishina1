// Дневник-книга: оглавление, страницы записей, перелистывание, правка прямо на странице.
// Страница вмещает 12 строк: когда она заполнена, текст переходит на следующую и книга перелистывается сама.
// Всё хранится в localStorage этого браузера (запись — одна строка текста) и никуда не отправляется.
(() => {
  const $ = (id) => document.getElementById(id);
  const KEY = "tishina-diary", DRAFT = "tishina-diary-draft";
  const LINES = 12, LN = 28; // строк на странице и высота строки (px), как --ln в CSS
  const MOODS = { sun: ["☀️", "Светло"], calm: ["🌿", "Спокойно"], sad: ["🌧️", "Грустно"], anx: ["⚡", "Тревожно"], joy: ["✨", "Вдохновлённо"] };
  const toast = (t) => window.showToast?.(t);
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
  const drop = (k) => { try { localStorage.removeItem(k); } catch {} };
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));
  const fmt = (ms) => new Date(ms).toLocaleString("ru-RU", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const today = () => new Date().toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
  const h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const btn = (cls, text, fn) => { const b = h("button", cls, text); b.type = "button"; b.addEventListener("click", fn); return b; };

  const book = $("book"), pagesEl = $("pages"), stageL = $("stageL"), stageR = $("stageR");
  const mqSingle = matchMedia("(max-width: 860px)"), mqReduce = matchMedia("(prefers-reduced-motion: reduce)");
  let entries = load(KEY, []); if (!Array.isArray(entries)) entries = [];
  let query = "", pageList = [], single = mqSingle.matches, cur = 0, busy = false, queuedPos = null, draftT, focusReq = null;
  let statusText = "Черновик сохраняется сам";
  const byId = (id) => entries.find((e) => e.id === id);

  /* --- измерение строк: скрытый двойник страницы того же размера --- */
  const meas = h("div", "meas"); meas.setAttribute("aria-hidden", "true"); document.body.append(meas);
  const sink = h("textarea", "sink"); sink.setAttribute("aria-hidden", "true"); sink.tabIndex = -1; book.parentElement.append(sink);
  let measW = 0; const cache = new Map();
  function textWidth() {
    const vw = document.documentElement.clientWidth;
    const app = Math.min(1180, vw) - (vw <= 760 ? 36 : 60);
    const bookW = Math.min(1020, app), pagesW = bookW - (vw <= 860 ? 28 : 44);
    return Math.floor((single ? pagesW : pagesW / 2) - 2 * (vw <= 860 ? 22 : 30)) - 2;
  }
  function setWidth() { const w = textWidth(); if (w !== measW) { measW = w; meas.style.width = w + "px"; cache.clear(); return true; } return false; }
  const lines = (t) => { meas.textContent = t + "\u200b"; return Math.round(meas.offsetHeight / LN); };
  // Делит текст на страницы по 12 строк; склейка кусков даёт исходный текст без потерь.
  function paginate(text) {
    const out = []; let rest = text;
    for (;;) {
      if (lines(rest) <= LINES) { out.push(rest); return out; }
      let lo = 0, hi = rest.length;
      while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (lines(rest.slice(0, mid)) <= LINES) lo = mid; else hi = mid - 1; }
      let cut = Math.max(1, lo);
      const sp = Math.max(rest.lastIndexOf(" ", cut - 1), rest.lastIndexOf("\n", cut - 1));
      if (sp > cut * 0.6) cut = sp + 1;
      out.push(rest.slice(0, cut)); rest = rest.slice(cut);
    }
  }
  // Ручной разрыв страницы хранится в тексте как \f; brk[i] = перед куском i стоит ручной разрыв.
  function split(text) {
    const chunks = [], brk = [];
    text.split("\f").forEach((seg, si) => paginate(seg).forEach((c, ci) => { chunks.push(c); brk.push(si > 0 && ci === 0); }));
    return { chunks, brk };
  }
  const joinC = (chunks, brk) => chunks.map((c, i) => (brk[i] ? "\f" : "") + c).join("");
  const startOf = (f, k) => { let n = 0; for (let i = 0; i < k; i++) n += (f.brk[i] ? 1 : 0) + f.chunks[i].length; return n + (f.brk[k] ? 1 : 0); };
  const chunksOf = (e) => { const k = `${e.id}|${e.updated}`; if (!cache.has(k)) cache.set(k, split(e.text).chunks); return cache.get(k); };

  /* --- формы: новая запись и правка. Текст хранится кусками по страницам --- */
  const mkNew = (title = "", text = "", mood = null) => ({ kind: "new", id: null, title, mood, ...split(text) });
  let newForm, editForm = null;
  const formText = (f) => joinC(f.chunks, f.brk);

  /* --- модель книги --- */
  function model() {
    const list = [{ t: "toc" }];
    [...entries].sort((a, b) => a.created - b.created).forEach((e) => {
      if (editForm && editForm.id === e.id) editForm.chunks.forEach((_, i) => list.push({ t: "edit", part: i, parts: editForm.chunks.length }));
      else chunksOf(e).forEach((c, i, a) => list.push({ t: "entry", id: e.id, part: i, parts: a.length, text: c }));
    });
    if (list.length % 2) list.push({ t: "filler" }); // новая запись начинается на правой странице
    newForm.chunks.forEach((_, i) => list.push({ t: "new", part: i, parts: newForm.chunks.length }));
    pageList = list;
  }
  const leftOf = (pos) => (single ? null : 2 * pos - 1);
  const rightOf = (pos) => (single ? pos : 2 * pos);
  const lastPos = () => (single ? pageList.length - 1 : Math.floor((pageList.length - 1) / 2));
  const posOfPage = (p) => (single ? p : Math.ceil(p / 2));
  const firstIdx = (pred) => pageList.findIndex(pred);

  /* --- редактор страницы (общий для новой записи и правки) --- */
  function editorPage(p, form, d, idx, o) {
    const first = d.part === 0;
    const meta = h("div", "p-meta"); meta.append(h("span", "", first ? o.meta : "продолжение записи"));
    if (first && o.status) meta.append(h("span", "p-status draft", statusText));
    p.append(meta);
    if (first && o.heading) p.append(h("h3", "p-h", o.heading));
    if (first) {
      const moods = h("div", "p-moods"); moods.setAttribute("role", "radiogroup"); moods.setAttribute("aria-label", "Настроение");
      const paint = () => moods.querySelectorAll(".pm").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.mood === form.mood)));
      Object.entries(MOODS).forEach(([k, [emoji, label]]) => {
        const b = btn("pm", emoji, () => { form.mood = form.mood === k ? null : k; paint(); o.onChange?.(); });
        b.dataset.mood = k; b.title = label; b.setAttribute("role", "radio"); b.setAttribute("aria-label", label); moods.append(b);
      });
      paint();
      const title = h("input", "pf"); Object.assign(title, { type: "text", placeholder: "Заголовок (необязательно)", maxLength: 80, value: form.title });
      title.addEventListener("input", () => { form.title = title.value; o.onChange?.(); });
      p.append(moods, title);
    }
    const ta = h("textarea", "pf pt lined");
    Object.assign(ta, { placeholder: first ? "Что у тебя на душе? Ctrl+Enter — сохранить" : "", value: form.chunks[d.part] });
    ta.dataset.page = idx;
    ta.addEventListener("input", () => onType(form, d.part, ta, o));
    ta.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); o.onSave(); } });
    const foot = h("div", "p-actions");
    if (form.brk[d.part]) { const u = btn("pb", "⤺ Убрать разрыв", () => { unbreak(form, d.part); o.onChange?.(); }); u.title = "Склеить эту страницу с предыдущей"; foot.append(u); }
    const np = btn("pb", "⤵ Страница", () => { newPage(form, d.part, ta); o.onChange?.(); }); np.title = "Продолжить запись на следующей странице";
    foot.append(np);
    if (o.onCancel) foot.append(btn("pb", "Отмена", o.onCancel));
    foot.append(btn("pb primary", "Сохранить", o.onSave));
    p.append(ta, foot);
  }
  // Печать: пока строк не больше 12 — просто запоминаем; переполнение — переносим на следующую страницу.
  function onType(form, part, ta, o) {
    const v = ta.value; form.chunks[part] = v;
    if (lines(v) > LINES || (v === "" && part > 0 && !form.brk[part])) {
      const caret = startOf(form, part) + ta.selectionStart;
      Object.assign(form, split(formText(form)));
      reflowTo(form, caret);
    }
    o.onChange?.();
  }
  function reflowTo(form, caret) {
    let acc = 0, i = 0, local = 0;
    for (; i < form.chunks.length; i++) {
      const start = acc + (form.brk[i] ? 1 : 0), L = form.chunks[i].length;
      if (caret <= start + L || i === form.chunks.length - 1) { local = Math.max(0, Math.min(L, caret - start)); break; }
      acc = start + L;
    }
    const oldPos = cur; model();
    const idx = firstIdx((d) => d.t === form.kind && d.part === i), pos = posOfPage(idx);
    cur = Math.min(oldPos, lastPos());
    focusReq = { idx, caret: local };
    if (pos !== cur) { sink.value = ""; sink.focus(); goTo(pos); } else refresh();
  }
  // Ручное продолжение записи на новой странице (текст после курсора переходит на неё).
  function newPage(form, part, ta) {
    const v = ta.value, at = ta.selectionStart;
    form.chunks.splice(part, 1, v.slice(0, at), v.slice(at));
    form.brk.splice(part + 1, 0, true);
    reflowTo(form, startOf(form, part + 1));
  }
  function unbreak(form, part) {
    const abs = startOf(form, part) - 1;
    form.brk[part] = false;
    Object.assign(form, split(formText(form)));
    reflowTo(form, abs);
  }
  function applyFocus() {
    if (!focusReq || busy) return;
    const ta = book.querySelector(`textarea[data-page="${focusReq.idx}"]`), c = focusReq.caret;
    focusReq = null;
    if (!ta) return;
    ta.focus(); ta.setSelectionRange(c, c);
    if (sink.value) { ta.setRangeText(sink.value, c, c, "end"); sink.value = ""; ta.dispatchEvent(new Event("input")); } // то, что набрано во время перелистывания
  }

  /* --- страницы --- */
  function buildToc(p) {
    p.append(h("h3", "p-h", "Оглавление"));
    const search = h("input", "pf"); Object.assign(search, { type: "search", placeholder: "Поиск по записям…", value: query });
    const ol = h("ol", "toc"), count = h("div", "p-sub");
    const fill = () => {
      const list = pageList.map((d, i) => ({ d, i })).filter(({ d }) => d.t === "entry" && d.part === 0)
        .map(({ d, i }) => ({ e: byId(d.id), i, parts: d.parts })).filter(({ e }) => e && (!query || `${e.title} ${e.text}`.toLowerCase().includes(query)));
      count.textContent = entries.length ? `Записей: ${entries.length}` : "";
      if (!list.length) { ol.replaceChildren(h("li", "toc-empty", entries.length ? "Ничего не найдено." : "Пока пусто. Первая страница ждёт тебя.")); return; }
      ol.replaceChildren(...list.map(({ e, i, parts }) => {
        const li = h("li"), b = btn("toc-item", "", () => goTo(posOfPage(i)));
        b.append(h("span", "t-mood", MOODS[e.mood]?.[0] || "📝"), h("span", "t-title", e.title || e.text.replace(/\s+/g, " ").slice(0, 50) || fmt(e.created)),
          h("span", "t-pg", parts > 1 ? `стр. ${i + 1}–${i + parts}` : `стр. ${i + 1}`));
        li.append(b); return li;
      }));
    };
    search.addEventListener("input", () => { query = search.value.trim().toLowerCase(); fill(); });
    fill();
    const foot = h("div", "p-actions");
    foot.append(btn("pb", "⇩ Скачать копию", exportAll), btn("pb", "⇧ Загрузить копию", () => $("dImportFile").click()));
    const body = h("div", "p-body"); body.append(ol);
    p.append(search, count, body, foot);
  }
  function buildEntry(p, d) {
    const e = byId(d.id);
    if (!e) return;
    if (d.part === 0) p.append(h("div", "tape"));
    p.append(h("div", "p-meta", d.part === 0 ? `${MOODS[e.mood]?.[0] || "📝"} ${fmt(e.created)}` : "продолжение записи"));
    if (d.part === 0 && e.title) p.append(h("h3", "p-h", e.title));
    p.append(h("div", "entry-text lined", d.text));
    const foot = h("div", "p-actions");
    let t;
    const del = btn("pb", "Удалить", () => {
      if (!del.classList.contains("sure")) { del.classList.add("sure"); del.textContent = "Точно удалить?"; clearTimeout(t); t = setTimeout(() => { del.classList.remove("sure"); del.textContent = "Удалить"; }, 3000); return; }
      p.classList.add("tear"); setTimeout(() => removeEntry(e.id), 340);
    });
    foot.append(btn("pb", "✎ Править", () => startEdit(e)), del);
    p.append(foot);
  }
  function buildFiller(p) {
    const w = h("div", "filler"); w.append(h("div", "orn", "❦"), h("p", "", "Эта страница оставлена пустой для мыслей, которые ещё не пришли."));
    p.append(w);
  }
  function page(idx, side) {
    const p = h("div", "page side-" + side);
    if (idx == null || idx >= pageList.length) { p.classList.add("blank"); return p; }
    if (idx < 0) {
      p.classList.add("inside", "w0");
      const art = h("div", "in-art"); art.innerHTML = '<svg viewBox="0 0 100 100" class="ink-hand" aria-hidden="true"><use href="#hand6"/></svg>';
      p.append(art, h("div", "in-title", "Мой дневник"), h("div", "in-sub", "тишина · личные записи"), h("div", "in-note", "Если ты нашёл этот дневник — положи его на место."));
      return p;
    }
    p.classList.add("w" + (idx & 3));
    const d = pageList[idx];
    if (d.t === "toc") buildToc(p);
    else if (d.t === "entry") buildEntry(p, d);
    else if (d.t === "filler") buildFiller(p);
    else if (d.t === "edit") editorPage(p, editForm, d, idx, { meta: `Правка · ${fmt(byId(editForm.id)?.created || Date.now())}`, onSave: saveEdit, onCancel: cancelEdit });
    else if (d.t === "new") editorPage(p, newForm, d, idx, { meta: today(), heading: "Новая запись", onSave: saveNew, onChange: draftSave, status: true });
    if (d.t !== "toc") p.append(h("div", "p-num", String(idx + 1)));
    return p;
  }
  function refresh() {
    stageL.replaceChildren(page(leftOf(cur), "l"));
    stageR.replaceChildren(page(rightOf(cur), "r"));
    paintBar(); applyFocus();
  }
  const rebuild = () => { model(); cur = Math.min(cur, lastPos()); refresh(); };
  function paintBar() { $("bPrev").disabled = cur <= 0; $("bNext").disabled = cur >= lastPos(); }

  /* --- перелистывание --- */
  // Закладка-ленточка лежит в корешке; при перелистывании её тянет за страницей, а хвост раскачивается.
  const ribbonSwing = (dir) => window.Ribbon?.pull(dir);

  function goTo(pos) {
    pos = Math.max(0, Math.min(lastPos(), pos));
    if (busy) { queuedPos = pos; return; }
    if (pos === cur) return;
    const dir = pos > cur ? 1 : -1, old = cur;
    if (mqReduce.matches) { cur = pos; refresh(); return; }
    busy = true; ribbonSwing(dir);
    const leaf = h("div", "leaf"), fr = h("div", "face front"), bk = h("div", "face back");
    fr.append(page(rightOf(dir > 0 ? old : pos), "r")); bk.append(page(leftOf(dir > 0 ? pos : old), "l"));
    leaf.append(fr, bk);
    leaf.style.transform = dir > 0 ? "rotateY(0deg)" : "rotateY(-180deg)";
    pagesEl.append(leaf);
    if (dir > 0) stageR.replaceChildren(page(rightOf(pos), "r")); else stageL.replaceChildren(page(leftOf(pos), "l"));
    void leaf.offsetWidth;
    leaf.style.transform = dir > 0 ? "rotateY(-180deg)" : "rotateY(0deg)";
    cur = pos; paintBar();
    let ok = false;
    const done = () => {
      if (ok) return; ok = true;
      leaf.remove(); busy = false; refresh();
      if (queuedPos != null) { const q = queuedPos; queuedPos = null; goTo(q); }
    };
    leaf.addEventListener("transitionend", (e) => { if (e.target === leaf && e.propertyName === "transform") done(); });
    setTimeout(done, 1400);
  }

  /* --- действия с записями --- */
  function draftSave() {
    clearTimeout(draftT);
    draftT = setTimeout(() => {
      const text = formText(newForm);
      if (!newForm.title && !text && !newForm.mood) drop(DRAFT); else store(DRAFT, { title: newForm.title, text, mood: newForm.mood });
      statusText = "Черновик сохранён";
      document.querySelectorAll(".p-status.draft").forEach((n) => (n.textContent = statusText));
    }, 500);
  }
  function saveNew() {
    const title = newForm.title.trim(), text = formText(newForm).trim();
    if (!title && !text) return toast("Напиши хотя бы пару слов.");
    const now = Date.now();
    entries.unshift({ id: uid(), created: now, updated: now, mood: newForm.mood, title, text });
    if (!store(KEY, entries)) { entries.shift(); return toast("Не удалось сохранить: в браузере закончилось место."); }
    newForm = mkNew(); statusText = "Черновик сохраняется сам"; drop(DRAFT);
    rebuild(); goTo(lastPos());
    toast("Запись сохранена.");
  }
  function startEdit(e) {
    editForm = { kind: "edit", id: e.id, title: e.title, mood: e.mood || null, ...split(e.text) };
    model();
    const idx = firstIdx((d) => d.t === "edit" && d.part === 0);
    cur = Math.min(posOfPage(idx), lastPos());
    focusReq = { idx, caret: editForm.chunks[0].length };
    refresh();
  }
  function cancelEdit() { editForm = null; rebuild(); }
  function saveEdit() {
    const e = byId(editForm.id), title = editForm.title.trim(), text = formText(editForm).trim();
    if (!e) { editForm = null; return rebuild(); }
    if (!title && !text) return toast("Запись не может быть пустой.");
    Object.assign(e, { title, text, mood: editForm.mood, updated: Date.now() });
    store(KEY, entries); editForm = null; rebuild(); toast("Изменения сохранены.");
  }
  function removeEntry(id) {
    entries = entries.filter((e) => e.id !== id); store(KEY, entries);
    if (editForm?.id === id) editForm = null;
    rebuild(); toast("Запись удалена.");
  }

  /* --- копия в файл --- */
  function exportAll() {
    if (!entries.length) return toast("Пока нечего скачивать.");
    const blob = new Blob([JSON.stringify({ app: "tishina", version: 1, entries }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `tishina-diary-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }
  $("dImportFile").addEventListener("change", async (ev) => {
    const file = ev.target.files?.[0]; ev.target.value = "";
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const raw = Array.isArray(data) ? data : data.entries;
      if (!Array.isArray(raw)) throw 0;
      const have = new Set(entries.map((e) => e.id)); let added = 0;
      raw.forEach((e) => {
        if (!e || typeof e.text !== "string" || have.has(String(e.id))) return;
        const created = Number(e.created) || Date.now();
        entries.push({ id: String(e.id || uid()), created, updated: Number(e.updated) || created, mood: MOODS[e.mood] ? e.mood : null, title: String(e.title || "").slice(0, 80), text: e.text.slice(0, 20000) });
        have.add(String(e.id)); added++;
      });
      entries.sort((a, b) => b.created - a.created);
      store(KEY, entries); rebuild();
      toast(added ? `Добавлено записей: ${added}` : "Новых записей в файле нет.");
    } catch { toast("Не получилось прочитать файл — нужна копия, скачанная из дневника."); }
  });

  /* --- управление: кнопки, клавиши, свайп, размер окна --- */
  $("bPrev").addEventListener("click", () => goTo(cur - 1));
  $("bNext").addEventListener("click", () => goTo(cur + 1));
  $("bToc").addEventListener("click", () => goTo(0));
  $("bNew").addEventListener("click", () => goTo(lastPos()));
  addEventListener("keydown", (e) => {
    if ($("viewDiary").hidden || e.target.closest?.("input, textarea, select, [contenteditable]")) return;
    if (e.key === "ArrowRight") goTo(cur + 1); else if (e.key === "ArrowLeft") goTo(cur - 1);
  });
  let sx = 0, sy = 0, track = false;
  book.addEventListener("pointerdown", (e) => { track = !e.target.closest("input, textarea, button"); sx = e.clientX; sy = e.clientY; });
  book.addEventListener("pointerup", (e) => {
    if (!track) return; track = false;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) > 60 && Math.abs(dy) < 45) goTo(cur + (dx < 0 ? 1 : -1));
  });
  function relayout() {
    if (busy) return;
    const p = rightOf(cur), was = single; single = mqSingle.matches; book.classList.toggle("single", single);
    const changed = setWidth();
    if (!changed && was === single) return;
    Object.assign(newForm, split(formText(newForm)));
    if (editForm) Object.assign(editForm, split(formText(editForm)));
    model(); cur = Math.min(posOfPage(was === single ? p : p), lastPos()); refresh();
  }
  let rT; addEventListener("resize", () => { clearTimeout(rT); rT = setTimeout(relayout, 150); });
  mqSingle.addEventListener("change", relayout);

  /* --- старт --- */
  book.classList.toggle("single", single);
  setWidth();
  const d = load(DRAFT, null);
  if (d && (d.title || d.text || d.mood)) { newForm = mkNew(d.title || "", d.text || "", MOODS[d.mood] ? d.mood : null); statusText = "Восстановлен несохранённый черновик"; }
  else newForm = mkNew();
  model(); cur = lastPos(); refresh();
  document.fonts?.ready.then(() => { cache.clear(); Object.assign(newForm, split(formText(newForm))); rebuild(); });
})();
