// Плейлист на сайте: файлы с устройства и прямые ссылки на аудио.
// Список (порядок, удаление) сохраняется в браузере (IndexedDB); на сервер ничего не отправляется.
const audio = document.getElementById("audio");
const audioFile = document.getElementById("audioFile");
const playPauseButton = document.getElementById("playPause");
const progress = document.getElementById("progress");
const progressFill = document.getElementById("progressFill");
const queueEl = document.getElementById("queue");
const clearBtn = document.getElementById("clearQueue");
const nameEl = document.getElementById("trackName"), artistEl = document.getElementById("trackArtist");
const initName = nameEl.textContent, initArtist = artistEl.textContent;
let queue = [], idx = -1;
const fresh = new Set();

/* --- хранилище --- */
const DB = new Promise((resolve) => {
  try {
    const r = indexedDB.open("tishina", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => resolve(null);
  } catch { resolve(null); }
});
async function kv(mode, fn) {
  const db = await DB;
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction("kv", mode);
      const req = fn(tx.objectStore("kv"));
      tx.oncomplete = () => resolve(req?.result);
      tx.onerror = tx.onabort = () => resolve();
    } catch { resolve(); }
  });
}
const saveOrder = () => kv("readwrite", (s) => s.put(queue.map((t) => t.id), "order"));

/* --- вспомогательное --- */
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));
const mk = (r) => ({ ...r, src: r.blob ? URL.createObjectURL(r.blob) : r.url });
function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return "0:00";
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}
function updatePlayButton() {
  const playing = !audio.paused;
  playPauseButton.textContent = playing ? "Ⅱ" : "▶";
  playPauseButton.setAttribute("aria-label", playing ? "Пауза" : "Воспроизвести");
}
function ctl(label, title, fn, disabled) {
  const b = document.createElement("button");
  b.type = "button"; b.className = "q-btn"; b.textContent = label; b.title = title; b.setAttribute("aria-label", title);
  b.disabled = !!disabled; b.addEventListener("click", fn);
  if (label === "✕") b.classList.add("del");
  return b;
}

/* --- список --- */
function renderQueue() {
  queueEl.replaceChildren(...queue.map((t, i) => {
    const li = document.createElement("li");
    li.className = (i === idx ? "on" : "") + (fresh.has(t.id) ? " new" : "");
    const title = document.createElement("button");
    title.type = "button"; title.className = "q-title"; title.textContent = `${i + 1}. ${t.name}`;
    title.addEventListener("click", () => playTrack(i));
    li.append(title,
      ctl("↑", "Выше", () => moveTrack(i, -1), i === 0),
      ctl("↓", "Ниже", () => moveTrack(i, 1), i === queue.length - 1),
      ctl("✕", "Удалить из плейлиста", () => removeTrack(i)));
    return li;
  }));
  document.getElementById("audioState").textContent = queue.length ? `Треков: ${queue.length}` : "Добавь файлы или ссылку";
  clearBtn.hidden = !queue.length;
}
function loadTrack(i, autoplay) {
  idx = (i + queue.length) % queue.length;
  const t = queue[idx];
  audio.src = t.src;
  nameEl.textContent = t.name; artistEl.textContent = t.note;
  renderQueue();
  if (autoplay) audio.play().catch(() => showToast("Нажми ▶, чтобы запустить музыку."));
}
const playTrack = (i) => queue.length && loadTrack(i, true);

function stopAll() {
  idx = -1; audio.pause(); audio.removeAttribute("src"); audio.load();
  nameEl.textContent = initName; artistEl.textContent = initArtist;
  progressFill.style.width = "0"; document.getElementById("currentTime").textContent = "0:00"; document.getElementById("duration").textContent = "0:00";
  updatePlayButton();
}
function addTracks(recs) {
  const wasEmpty = !queue.length;
  const items = recs.map((r) => mk({ id: uid(), ...r }));
  queue.push(...items); items.forEach((t) => fresh.add(t.id)); renderQueue(); fresh.clear();
  items.forEach((t) => kv("readwrite", (s) => s.put({ id: t.id, name: t.name, note: t.note, url: t.url, blob: t.blob }, "t:" + t.id)));
  saveOrder();
  if (wasEmpty) playTrack(0); else showToast(`Добавлено треков: ${items.length}`);
}
function removeTrack(i) {
  const li = queueEl.children[i];
  if (!li || li.classList.contains("out")) return;
  const id = queue[i].id;
  li.classList.add("out");
  setTimeout(() => { const k = queue.findIndex((t) => t.id === id); if (k >= 0) doRemove(k); }, 260);
}
function doRemove(i) {
  const [t] = queue.splice(i, 1);
  if (t.blob) URL.revokeObjectURL(t.src);
  kv("readwrite", (s) => s.delete("t:" + t.id)); saveOrder();
  if (i === idx) {
    if (queue.length) { const was = !audio.paused; loadTrack(Math.min(i, queue.length - 1), was); }
    else { stopAll(); renderQueue(); }
  } else { if (i < idx) idx--; renderQueue(); }
  showToast("Трек удалён из плейлиста.");
}
function moveTrack(i, d) {
  const j = i + d;
  if (j < 0 || j >= queue.length) return;
  [queue[i], queue[j]] = [queue[j], queue[i]];
  if (idx === i) idx = j; else if (idx === j) idx = i;
  saveOrder(); renderQueue();
}
let clearTimer;
clearBtn.addEventListener("click", () => {
  if (!clearBtn.dataset.sure) {
    clearBtn.dataset.sure = "1"; clearBtn.textContent = "Точно?";
    clearTimer = setTimeout(() => { delete clearBtn.dataset.sure; clearBtn.textContent = "Очистить"; }, 3000);
    return;
  }
  clearTimeout(clearTimer); delete clearBtn.dataset.sure; clearBtn.textContent = "Очистить";
  queue.forEach((t) => t.blob && URL.revokeObjectURL(t.src));
  queue = []; kv("readwrite", (s) => s.clear()); stopAll(); renderQueue();
  showToast("Плейлист очищен.");
});

/* --- добавление --- */
document.getElementById("addAudio").addEventListener("click", () => audioFile.click());
audioFile.addEventListener("change", (e) => {
  const files = [...(e.target.files || [])];
  if (files.length) addTracks(files.map((f) => ({ name: f.name.replace(/\.[^.]+$/, ""), blob: f, note: "Твой файл · локально" })));
  audioFile.value = "";
});
function addUrl() {
  const input = document.getElementById("audioUrl");
  let url;
  try { url = new URL(input.value.trim()); } catch { return showToast("Вставь ссылку вида https://…/трек.mp3"); }
  if (!/^https?:$/.test(url.protocol)) return showToast("Нужна ссылка http(s).");
  if (/(^|\.)vk\.(com|ru)$/.test(url.hostname)) return showToast("VK не отдаёт аудио — ссылки VK вставляй в окно «VK Музыка».");
  const name = decodeURIComponent(url.pathname.split("/").pop() || "").replace(/\.[^.]+$/, "") || url.hostname;
  addTracks([{ name, url: url.href, note: url.hostname }]);
  input.value = "";
}
document.getElementById("audioUrlGo").addEventListener("click", addUrl);
document.getElementById("audioUrl").addEventListener("keydown", (e) => { if (e.key === "Enter") addUrl(); });

/* --- плеер --- */
playPauseButton.addEventListener("click", () => {
  if (!audio.getAttribute("src")) {
    if (queue.length) return playTrack(Math.max(idx, 0));
    return showToast("Сначала добавь файлы или ссылку на аудио.");
  }
  if (audio.paused) audio.play().catch(() => showToast("Не удалось запустить аудио.")); else audio.pause();
});
audio.addEventListener("play", updatePlayButton);
audio.addEventListener("pause", updatePlayButton);
audio.addEventListener("error", () => { if (audio.getAttribute("src")) showToast("Не удалось воспроизвести этот трек."); });
audio.addEventListener("ended", () => { if (queue.length > 1) playTrack(idx + 1); else updatePlayButton(); });
audio.addEventListener("timeupdate", () => {
  progressFill.style.width = `${audio.duration ? (audio.currentTime / audio.duration) * 100 : 0}%`;
  document.getElementById("currentTime").textContent = formatTime(audio.currentTime);
  document.getElementById("duration").textContent = formatTime(audio.duration);
});
progress.addEventListener("click", (e) => {
  if (!audio.duration) return;
  const b = progress.getBoundingClientRect();
  audio.currentTime = Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)) * audio.duration;
});
progress.addEventListener("keydown", (e) => {
  if (!audio.duration) return;
  if (e.key === "ArrowRight") audio.currentTime = Math.min(audio.duration, audio.currentTime + 5);
  if (e.key === "ArrowLeft") audio.currentTime = Math.max(0, audio.currentTime - 5);
});
document.getElementById("volume").addEventListener("input", (e) => { audio.volume = Number(e.target.value); });
document.getElementById("mute").addEventListener("click", () => {
  audio.muted = !audio.muted;
  document.getElementById("mute").textContent = audio.muted ? "×" : "◖";
});
document.getElementById("prevTrack").addEventListener("click", () => {
  if (!queue.length) return;
  if (audio.currentTime > 3) audio.currentTime = 0; else playTrack(idx - 1);
});
document.getElementById("nextTrack").addEventListener("click", () => queue.length ? playTrack(idx + 1) : showToast("Плейлист пуст."));

/* --- восстановление сохранённого плейлиста --- */
(async () => {
  const order = await kv("readonly", (s) => s.get("order"));
  if (!order?.length) return;
  const recs = await Promise.all(order.map((id) => kv("readonly", (s) => s.get("t:" + id))));
  queue = recs.filter(Boolean).map(mk);
  renderQueue();
})();
renderQueue();
