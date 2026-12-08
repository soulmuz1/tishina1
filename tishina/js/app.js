// Основные настройки интерфейса, фоновые сцены и модальные окна.
const scenes = {
  rain: {
    video: "media/rain.mp4", // положи сюда зацикленное видео — оно заменит анимацию
    name: "ДОЖДЛИВЫЙ ВЕЧЕР",
    image: "https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=2000&q=85"
  },
  forest: {
    video: "media/forest.mp4", // положи сюда зацикленное видео — оно заменит анимацию
    name: "ТИХИЙ ЛЕС",
    image: "https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=2000&q=85"
  },
  ocean: {
    video: "media/ocean.mp4", // положи сюда зацикленное видео — оно заменит анимацию
    name: "ОКЕАН",
    image: "https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=2000&q=85"
  }
};

const wallpaper = document.getElementById("wallpaper");
const ambientVideo = document.getElementById("ambientVideo");

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  window.setTimeout(() => toast.classList.remove("show"), 2600);
}

function setScene(sceneKey) {
  const scene = scenes[sceneKey];
  if (!scene) return;

  wallpaper.style.backgroundImage = `url("${scene.image}")`;
  wallpaper.classList.remove("swap"); void wallpaper.offsetWidth; wallpaper.classList.add("swap");
  document.getElementById("sceneStatus").textContent = scene.name;
  window.Live?.set(sceneKey, scene.video);
  window.Sound?.scene(sceneKey, scene.name);

  document.querySelectorAll(".scene").forEach((button) => {
    button.classList.toggle("active", button.dataset.scene === sceneKey);
  });

  try {
    localStorage.setItem("tishina-scene", sceneKey);
  } catch (error) {
    // Сайт продолжит работать, даже если хранилище недоступно.
  }
}

document.querySelectorAll(".scene").forEach((button) => {
  button.addEventListener("click", () => setScene(button.dataset.scene));
});

document.getElementById("fullscreen").addEventListener("click", () => {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.();
  } else {
    document.exitFullscreen?.();
  }
});

function openModal(id) {
  const modal = document.getElementById(id);
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
}

function closeModal(id) {
  const modal = document.getElementById(id);
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
}

document.getElementById("settings").addEventListener("click", () => openModal("settingsModal"));

document.querySelectorAll("[data-close]").forEach((button) => {
  button.addEventListener("click", () => closeModal(button.dataset.close));
});

document.querySelectorAll(".modal").forEach((modal) => {
  modal.addEventListener("click", (event) => {
    if (event.target === modal) closeModal(modal.id);
  });
});

function chooseVideo() {
  document.getElementById("videoFile").click();
}

document.getElementById("uploadVideo").addEventListener("click", chooseVideo);
document.getElementById("settingsVideo").addEventListener("click", chooseVideo);

document.getElementById("videoFile").addEventListener("change", (event) => {
  const file = event.target.files?.[0];
  if (!file) return;

  ambientVideo.src = URL.createObjectURL(file);
  window.Live?.userVideo();
  ambientVideo.play().catch(() => {
    showToast("Нажми на страницу, чтобы разрешить запуск видео.");
  });
  closeModal("settingsModal");
  showToast("Твои видеообои установлены.");
});

const immersionElements = Array.from(document.querySelectorAll(".topbar, .hero, .dashboard, .vk-panel, .footer, .games, .diary"));

let immersionMode = false;
let exitButton = null;

document.getElementById("immersionToggle").addEventListener("click", () => {
  immersionMode = !immersionMode;
  immersionElements.forEach((element) => {
    element.classList.toggle("immersive-hidden", immersionMode);
  });

  const toggle = document.getElementById("immersionToggle");
  toggle.textContent = immersionMode ? "Вернуть интерфейс" : "◉ Режим погружения";

  if (immersionMode) {
    exitButton = document.createElement("button");
    exitButton.className = "icon-btn exit-immersive";
    exitButton.type = "button";
    exitButton.textContent = "＋";
    exitButton.setAttribute("aria-label", "Вернуть интерфейс");
    exitButton.addEventListener("click", () => toggle.click());
    document.body.append(exitButton);
  } else {
    exitButton?.remove();
    exitButton = null;
  }
});

// Восстанавливаем выбранную сцену, если браузер разрешает localStorage.
try {
  const savedScene = localStorage.getItem("tishina-scene");
  if (savedScene && scenes[savedScene]) setScene(savedScene);
  else setScene("rain");
} catch (error) {
  setScene("rain");
}
