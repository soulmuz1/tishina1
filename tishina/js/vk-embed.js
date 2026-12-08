// VK Музыка: ссылка на плейлист или код для вставки → официальный виджет VK.
// Плеер живёт в «доке», который никогда не переносится по DOM, поэтому музыка не прерывается
// при сворачивании, смене сцены и режиме погружения.
const $ = (id) => document.getElementById(id);
const vkModal = $("vkModal"), vkInput = $("vkInput"), dock = $("vkDock"), mount = $("vkMount");
const VK_KEY = "tishina-vk";
const VK_HOSTS = ["vk.com", "vk.ru", "m.vk.com", "vkvideo.ru"];

function vkModalToggle(open) {
  vkModal.classList.toggle("open", open);
  vkModal.setAttribute("aria-hidden", String(!open));
  if (open) vkInput.focus();
}

function parseVk(raw) {
  const s = raw.trim();
  const frame = s.match(/<iframe[^>]+src=["']([^"']+)["']/i);
  if (frame) {
    try {
      const u = new URL(frame[1].replace(/^\/\//, "https://"));
      return u.protocol === "https:" && VK_HOSTS.includes(u.hostname) ? { type: "iframe", src: u.href } : null;
    } catch { return null; }
  }
  const code = s.match(/VK\.Widgets\.Playlist\s*\(\s*["'][^"']*["']\s*,\s*(-?\d+)\s*,\s*(\d+)\s*,\s*["']([^"']*)["']/i);
  if (code) return { type: "playlist", owner: +code[1], id: +code[2], hash: code[3] };
  // vk.com/music/playlist/-123_45_hash  |  vk.com/audios123?z=audio_playlist123_45/hash
  const link = s.match(/vk\.(?:com|ru)\/(?:music\/(?:playlist|album)\/|audios-?\d+\?z=audio_playlist)(-?\d+)_(\d+)(?:[_\/]([a-z0-9]+))?/i);
  if (link) return { type: "playlist", owner: +link[1], id: +link[2], hash: link[3] || "" };
  return null;
}

let apiPromise;
function loadVkApi() {
  if (window.VK?.Widgets) return Promise.resolve();
  apiPromise ||= new Promise((resolve, reject) => {
    const urls = ["https://vk.com/js/api/openapi.js?169", "https://vk.ru/js/api/openapi.js?169"];
    const next = () => {
      const src = urls.shift();
      if (!src) return reject(new Error("VK API недоступен"));
      const el = document.createElement("script");
      el.src = src; el.async = true;
      el.onload = () => (window.VK?.Widgets ? resolve() : next());
      el.onerror = () => { el.remove(); next(); };
      document.head.append(el);
    };
    next();
  });
  return apiPromise;
}

function status(text) {
  const p = document.createElement("p");
  p.className = "vk-status"; p.textContent = text;
  mount.replaceChildren(p);
}

async function renderVk(src) {
  dock.classList.add("on"); dock.classList.remove("min");
  if (src.type === "iframe") {
    const f = document.createElement("iframe");
    f.src = src.src; f.allow = "autoplay; encrypted-media; fullscreen"; f.className = "vk-frame";
    mount.replaceChildren(f);
    return;
  }
  status("Подключаем VK…");
  try {
    await loadVkApi();
    const box = document.createElement("div");
    box.id = `tishina_vk_${Math.abs(src.owner)}_${src.id}`;
    mount.replaceChildren(box);
    window.VK.Widgets.Playlist(box.id, src.owner, src.id, src.hash, { width: "auto" });
  } catch {
    status("VK не загрузился. Проверь интернет/блокировщики или открой плейлист прямо в VK.");
  }
}

function applyVk(raw = vkInput.value) {
  const src = parseVk(raw);
  if (!raw.trim()) return showToast("Вставь ссылку на плейлист или код для вставки.");
  if (!src) return showToast("Не распознал. Нужна ссылка на плейлист/альбом VK или код из «Поделиться → Экспортировать».");
  try { localStorage.setItem(VK_KEY, JSON.stringify(src)); } catch {}
  renderVk(src); vkModalToggle(false); vkInput.value = ""; inline.value = "";
  showToast("Плейлист подключён. Нажми ▶, затем «Свернуть» — музыка продолжит играть.");
}

$("vkOpen").addEventListener("click", () => vkModalToggle(true));
$("vkChange").addEventListener("click", () => vkModalToggle(true));
const inline = $("vkInline");
$("vkApply").addEventListener("click", () => applyVk());
$("vkGo").addEventListener("click", () => applyVk(inline.value));
inline.addEventListener("keydown", (e) => { if (e.key === "Enter") applyVk(inline.value); });
inline.addEventListener("paste", () => setTimeout(() => { if (parseVk(inline.value)) applyVk(inline.value); }));
vkInput.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) applyVk(); });
$("vkMin").addEventListener("click", () => {
  const min = dock.classList.toggle("min");
  $("vkMin").textContent = min ? "Развернуть" : "Свернуть";
});
$("vkClear").addEventListener("click", () => {
  mount.replaceChildren(); dock.classList.remove("on");
  try { localStorage.removeItem(VK_KEY); } catch {}
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape") vkModalToggle(false); });

try {
  const saved = JSON.parse(localStorage.getItem(VK_KEY) || "null");
  if (saved) renderVk(saved);
} catch {}
