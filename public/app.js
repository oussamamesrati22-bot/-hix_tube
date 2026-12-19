const loginScreen = document.querySelector("#loginScreen");
const app = document.querySelector("#app");
const loginForm = document.querySelector("#loginForm");
const nameInput = document.querySelector("#nameInput");
const videoGrid = document.querySelector("#videoGrid");
const searchInput = document.querySelector("#searchInput");
const toast = document.querySelector("#toast");

let currentName = localStorage.getItem("shahidName") || "";
let state = null;
let currentCategory = "الكل";
let currentView = "home";
let searchTerm = "";
let selectedVideo = null;

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "حدث خطأ");
  return data;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2400);
}

function escapeHtml(value) {
  const element = document.createElement("span");
  element.textContent = value || "";
  return element.innerHTML;
}

function avatarMarkup(name, avatar, className = "channel-avatar") {
  if (avatar) return `<div class="${className}"><img src="${avatar}" alt=""></div>`;
  return `<div class="${className}">${escapeHtml(name.trim().charAt(0).toUpperCase() || "؟")}</div>`;
}

function openDialog(id) {
  document.querySelector(`#${id}`).showModal();
}

function closeDialog(id) {
  document.querySelector(`#${id}`).close();
}

async function loadState() {
  state = await api(`/api/state?name=${encodeURIComponent(currentName)}`);
  updateAvatar();
  renderVideos();
}

function updateAvatar() {
  const initial = document.querySelector("#avatarInitial");
  const button = document.querySelector("#avatarButton");
  const preview = document.querySelector("#profilePreview");
  const profileInitial = document.querySelector("#profileInitial");
  if (state?.avatar) {
    initial.innerHTML = `<img src="${state.avatar}" alt="">`;
    preview.innerHTML = `<img src="${state.avatar}" alt="">`;
  } else {
    initial.textContent = currentName.charAt(0).toUpperCase() || "؟";
    preview.innerHTML = "";
    preview.append(Object.assign(document.createElement("span"), {
      id: "profileInitial",
      textContent: currentName.charAt(0).toUpperCase() || "؟"
    }));
  }
  button.title = currentName;
}

function renderVideos() {
  if (!state) return;
  let videos = [...state.videos];

  if (currentView === "liked") {
    videos = videos.filter((video) => video.likedBy?.includes(currentName));
  } else if (currentView === "subscriptions") {
    videos = videos.filter((video) => state.subscribedChannels.includes(video.channel));
  } else if (currentView === "uploads") {
    videos = videos.filter((video) => video.channel === currentName);
  }

  if (currentCategory !== "الكل") {
    videos = videos.filter((video) => video.category === currentCategory);
  }
  if (searchTerm) {
    videos = videos.filter((video) =>
      `${video.title} ${video.channel} ${video.description}`.toLowerCase().includes(searchTerm)
    );
  }

  if (!videos.length) {
    videoGrid.innerHTML = `<div class="empty-state"><div><h2>لا توجد فيديوهات هنا</h2><p>جرّب قسمًا آخر أو ارفع أول فيديو.</p></div></div>`;
    return;
  }

  videoGrid.innerHTML = videos.map((video) => {
    const avatar = state.users?.[video.channel]?.avatar || "";
    const thumb = video.thumbnail
      ? `<img src="${video.thumbnail}" alt="" loading="lazy">`
      : `<div class="thumbnail-placeholder">▶</div>`;
    return `
      <article class="video-card">
        <button class="thumbnail-button" data-video="${video.id}" aria-label="تشغيل ${escapeHtml(video.title)}">
          ${thumb}
          <span class="duration">${escapeHtml(video.duration)}</span>
        </button>
        <div class="video-details">
          ${avatarMarkup(video.channel, avatar)}
          <div class="video-copy">
            <h3>${escapeHtml(video.title)}</h3>
            <p>${escapeHtml(video.channel)}</p>
            <p>${escapeHtml(video.views)} مشاهدة · ${escapeHtml(video.age)}</p>
          </div>
        </div>
      </article>
    `;
  }).join("");
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = nameInput.value.trim();
  if (!name) return;
  try {
    await api("/api/login", {
      method: "POST",
      body: JSON.stringify({ name })
    });
    currentName = name;
    localStorage.setItem("shahidName", name);
    loginScreen.classList.add("hidden");
    app.classList.remove("hidden");
    await loadState();
  } catch (error) {
    showToast(error.message);
  }
});

document.querySelector("#searchForm").addEventListener("submit", (event) => {
  event.preventDefault();
  searchTerm = searchInput.value.trim().toLowerCase();
  renderVideos();
});

document.querySelector("#chips").addEventListener("click", (event) => {
  const chip = event.target.closest("[data-category]");
  if (!chip) return;
  document.querySelectorAll(".chip").forEach((item) => item.classList.remove("active"));
  chip.classList.add("active");
  currentCategory = chip.dataset.category;
  renderVideos();
});

document.querySelector("#sidebar").addEventListener("click", (event) => {
  const action = event.target.closest("[data-action]");
  if (action?.dataset.action === "upload") {
    openDialog("uploadDialog");
    return;
  }
  const item = event.target.closest("[data-view]");
  if (!item) return;
  document.querySelectorAll(".side-item").forEach((element) => element.classList.remove("active"));
  item.classList.add("active");
  currentView = item.dataset.view;
  renderVideos();
});

videoGrid.addEventListener("click", (event) => {
  const button = event.target.closest("[data-video]");
  if (!button) return;
  const video = state.videos.find((item) => item.id === button.dataset.video);
  if (video) openPlayer(video);
});

function openPlayer(video) {
  selectedVideo = video;
  document.querySelector("#playerTitle").textContent = video.title;
  document.querySelector("#playerDescription").textContent = video.description || "لا يوجد وصف";
  document.querySelector("#playerMeta").textContent = `${video.channel} · ${video.views} مشاهدة · ${video.likes || 0} إعجاب`;
  const player = document.querySelector("#videoPlayer");
  player.src = video.videoUrl;
  player.load();
  const liked = video.likedBy?.includes(currentName);
  const likeButton = document.querySelector("#likeButton");
  likeButton.textContent = `${liked ? "♥" : "♡"} إعجاب · ${video.likes || 0}`;
  likeButton.classList.toggle("active", Boolean(liked));
  const subscribed = state.subscribedChannels.includes(video.channel);
  const subscribeButton = document.querySelector("#subscribeButton");
  subscribeButton.textContent = subscribed ? "تم الاشتراك" : "اشتراك";
  subscribeButton.classList.toggle("active", subscribed);
  subscribeButton.disabled = video.channel === currentName;
  const dialog = document.querySelector("#playerDialog");
  if (!dialog.open) openDialog("playerDialog");
}

document.querySelector("#likeButton").addEventListener("click", async () => {
  if (!selectedVideo) return;
  try {
    state = await api("/api/like", {
      method: "POST",
      body: JSON.stringify({ name: currentName, videoId: selectedVideo.id })
    });
    selectedVideo = state.videos.find((video) => video.id === selectedVideo.id);
    openPlayer(selectedVideo);
  } catch (error) {
    showToast(error.message);
  }
});

document.querySelector("#subscribeButton").addEventListener("click", async () => {
  if (!selectedVideo) return;
  try {
    state = await api("/api/subscribe", {
      method: "POST",
      body: JSON.stringify({ name: currentName, channel: selectedVideo.channel })
    });
    const subscribed = state.subscribedChannels.includes(selectedVideo.channel);
    showToast(subscribed ? "تم الاشتراك" : "تم إلغاء الاشتراك");
    openPlayer(selectedVideo);
  } catch (error) {
    showToast(error.message);
  }
});

document.querySelector("#uploadTopButton").addEventListener("click", () => openDialog("uploadDialog"));
document.querySelector("#avatarButton").addEventListener("click", () => openDialog("profileDialog"));
document.querySelector("#profileSideButton").addEventListener("click", () => openDialog("profileDialog"));

document.querySelectorAll("[data-close]").forEach((button) => {
  button.addEventListener("click", () => closeDialog(button.dataset.close));
});

document.querySelectorAll("dialog").forEach((dialog) => {
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
});

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("تعذر قراءة الملف"));
    reader.readAsDataURL(file);
  });
}

async function makeVideoThumbnail(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.src = url;
    video.onloadeddata = () => {
      video.currentTime = Math.min(1, video.duration / 3 || 1);
    };
    video.onseeked = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 640;
        canvas.height = 360;
        canvas.getContext("2d").drawImage(video, 0, 0, 640, 360);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      } catch {
        resolve("");
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      resolve("");
    };
  });
}

document.querySelector("#uploadForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const file = document.querySelector("#videoFile").files[0];
  const title = document.querySelector("#videoTitle").value.trim();
  if (!file || !title) return;
  if (file.size > 22 * 1024 * 1024) {
    showToast("اختر فيديو أصغر من 22 ميغابايت للنسخة التجريبية");
    return;
  }
  const submitButton = event.currentTarget.querySelector("button[type=submit]");
  submitButton.disabled = true;
  submitButton.textContent = "جارٍ الرفع...";
  try {
    const [videoUrl, thumbnail] = await Promise.all([
      readFileAsDataUrl(file),
      makeVideoThumbnail(file)
    ]);
    state = await api("/api/upload", {
      method: "POST",
      body: JSON.stringify({
        name: currentName,
        title,
        description: document.querySelector("#videoDescription").value.trim(),
        category: document.querySelector("#videoCategory").value,
        videoUrl,
        thumbnail
      })
    });
    closeDialog("uploadDialog");
    event.currentTarget.reset();
    currentView = "uploads";
    document.querySelectorAll(".side-item").forEach((item) => item.classList.remove("active"));
    document.querySelector('[data-view="uploads"]').classList.add("active");
    renderVideos();
    showToast("تم رفع الفيديو ومشاركته");
  } catch (error) {
    showToast(error.message);
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "رفع ومشاركة";
  }
});

let pendingAvatar = "";
document.querySelector("#avatarFile").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  if (file.size > 3 * 1024 * 1024) {
    showToast("اختر صورة أصغر من 3 ميغابايت");
    event.target.value = "";
    return;
  }
  try {
    pendingAvatar = await readFileAsDataUrl(file);
    document.querySelector("#profilePreview").innerHTML = `<img src="${pendingAvatar}" alt="">`;
  } catch (error) {
    showToast(error.message);
  }
});

document.querySelector("#profileForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!pendingAvatar) {
    showToast("اختر صورة أولًا");
    return;
  }
  try {
    state = await api("/api/avatar", {
      method: "POST",
      body: JSON.stringify({ name: currentName, avatar: pendingAvatar })
    });
    pendingAvatar = "";
    updateAvatar();
    renderVideos();
    closeDialog("profileDialog");
    showToast("تم حفظ صورة الحساب");
  } catch (error) {
    showToast(error.message);
  }
});

document.querySelector("#menuButton").addEventListener("click", () => {
  document.querySelector("#sidebar").classList.toggle("collapsed");
});

(async () => {
  if (currentName) {
    try {
      await api("/api/login", {
        method: "POST",
        body: JSON.stringify({ name: currentName })
      });
      loginScreen.classList.add("hidden");
      app.classList.remove("hidden");
      await loadState();
    } catch (error) {
      localStorage.removeItem("shahidName");
      currentName = "";
      showToast(error.message);
    }
  }
})();
