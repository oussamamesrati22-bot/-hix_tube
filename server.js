const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const publicDir = path.join(__dirname, "public");
const dataFile = path.join(__dirname, "data.json");

const sampleState = {
  users: {},
  videos: [
    {
      id: "sample-1",
      title: "رحلة هادئة بين الجبال",
      description: "لقطات طبيعية وموسيقى هادئة.",
      channel: "ouss",
      views: "1.2m",
      age: "منذ 2 أيام",
      category: "طبيعة",
      duration: "10:34",
      videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
      thumbnail: "",
      likes: 1240,
      likedBy: [],
      subscribers: 320
    },
    {
      id: "sample-2",
      title: "تعلم البرمجة من الصفر",
      description: "رحلة تعليمية مبسطة للمبتدئين.",
      channel: "Code Ouss",
      views: "860k",
      age: "منذ أسبوع",
      category: "تعليم",
      duration: "18:12",
      videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4",
      thumbnail: "",
      likes: 980,
      likedBy: [],
      subscribers: 275
    },
    {
      id: "sample-3",
      title: "أفضل وصفات إفطار صيفي",
      description: "أفكار سريعة ولذيذة للمنزل.",
      channel: "Munch",
      views: "420k",
      age: "منذ 3 أيام",
      category: "طبخ",
      duration: "12:08",
      videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4",
      thumbnail: "",
      likes: 640,
      likedBy: [],
      subscribers: 190
    },
    {
      id: "sample-4",
      title: "موسيقى للعمل والتركيز",
      description: "جلسة هادئة للإنتاج والتركيز.",
      channel: "Sound Space",
      views: "2.1m",
      age: "منذ شهر",
      category: "موسيقى",
      duration: "1:05:20",
      videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4",
      thumbnail: "",
      likes: 2100,
      likedBy: [],
      subscribers: 510
    },
    {
      id: "sample-5",
      title: "جولة في مدينة المستقبل",
      description: "استكشف أبنية وأماكن ملهمة.",
      channel: "Wander",
      views: "735k",
      age: "منذ 5 أيام",
      category: "سفر",
      duration: "14:45",
      videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4",
      thumbnail: "",
      likes: 870,
      likedBy: [],
      subscribers: 230
    },
    {
      id: "sample-6",
      title: "تمارين منزلية سريعة",
      description: "روتين كامل يستغرق 15 دقيقة.",
      channel: "Fit Ouss",
      views: "610k",
      age: "منذ أسبوعين",
      category: "رياضة",
      duration: "15:00",
      videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/VolkswagenGTIReview.mp4",
      thumbnail: "",
      likes: 760,
      likedBy: [],
      subscribers: 180
    }
  ]
};

function readState() {
  if (!fs.existsSync(dataFile)) {
    fs.writeFileSync(dataFile, JSON.stringify(sampleState, null, 2));
  }
  const state = JSON.parse(fs.readFileSync(dataFile, "utf8"));
  let changed = false;
  for (const video of state.videos || []) {
    if (typeof video.thumbnail === "string" && video.thumbnail.startsWith("http")) {
      video.thumbnail = "";
      changed = true;
    }
  }
  if (changed) writeState(state);
  return state;
}

function writeState(state) {
  fs.writeFileSync(dataFile, JSON.stringify(state, null, 2));
}

function sendJson(res, status, value) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(JSON.stringify(value));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 45 * 1024 * 1024) {
        reject(new Error("حجم الملف كبير جدًا"));
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error("طلب غير صالح"));
      }
    });
  });
}

function cleanName(name) {
  return String(name || "").trim().replace(/\s+/g, " ").slice(0, 40);
}

function stateForUser(state, name) {
  const normalized = cleanName(name);
  const user = state.users[normalized] || null;
  return {
    name: normalized,
    avatar: user?.avatar || "",
    subscribedChannels: user?.subscribedChannels || [],
    users: state.users,
    videos: state.videos
  };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (url.pathname.startsWith("/api/")) {
    try {
      const state = readState();
      if (req.method === "GET" && url.pathname === "/api/state") {
        return sendJson(res, 200, stateForUser(state, url.searchParams.get("name")));
      }
      if (req.method === "POST" && url.pathname === "/api/login") {
        const body = await readJson(req);
        const name = cleanName(body.name);
        if (!name) return sendJson(res, 400, { error: "اكتب اسمك" });
        state.users[name] ||= { avatar: "", subscribedChannels: [] };
        writeState(state);
        return sendJson(res, 200, stateForUser(state, name));
      }
      if (req.method === "POST" && url.pathname === "/api/avatar") {
        const body = await readJson(req);
        const name = cleanName(body.name);
        if (!name || !state.users[name]) return sendJson(res, 400, { error: "المستخدم غير مسجل" });
        state.users[name].avatar = String(body.avatar || "");
        writeState(state);
        return sendJson(res, 200, stateForUser(state, name));
      }
      if (req.method === "POST" && url.pathname === "/api/upload") {
        const body = await readJson(req);
        const name = cleanName(body.name);
        const title = String(body.title || "").trim().slice(0, 120);
        if (!name || !title || !body.videoUrl) return sendJson(res, 400, { error: "أدخل اسمًا وعنوانًا واختر فيديو" });
        if (!state.users[name]) state.users[name] = { avatar: "", subscribedChannels: [] };
        state.videos.unshift({
          id: `video-${Date.now()}`,
          title,
          description: String(body.description || "").trim().slice(0, 500),
          channel: name,
          views: "0",
          age: "الآن",
          category: String(body.category || "عام").slice(0, 30),
          duration: "جديد",
          videoUrl: body.videoUrl,
          thumbnail: body.thumbnail || "",
          likes: 0,
          likedBy: [],
          subscribers: 0
        });
        writeState(state);
        return sendJson(res, 200, stateForUser(state, name));
      }
      if (req.method === "POST" && url.pathname === "/api/like") {
        const body = await readJson(req);
        const name = cleanName(body.name);
        const video = state.videos.find((item) => item.id === body.videoId);
        if (!name || !video) return sendJson(res, 400, { error: "بيانات الإعجاب غير صالحة" });
        video.likedBy ||= [];
        const index = video.likedBy.indexOf(name);
        if (index >= 0) {
          video.likedBy.splice(index, 1);
          video.likes = Math.max(0, (video.likes || 0) - 1);
        } else {
          video.likedBy.push(name);
          video.likes = (video.likes || 0) + 1;
        }
        writeState(state);
        return sendJson(res, 200, stateForUser(state, name));
      }
      if (req.method === "POST" && url.pathname === "/api/subscribe") {
        const body = await readJson(req);
        const name = cleanName(body.name);
        const channel = cleanName(body.channel);
        if (!name || !channel) return sendJson(res, 400, { error: "بيانات الاشتراك غير صالحة" });
        state.users[name] ||= { avatar: "", subscribedChannels: [] };
        state.users[name].subscribedChannels ||= [];
        const list = state.users[name].subscribedChannels;
        const index = list.indexOf(channel);
        if (index >= 0) list.splice(index, 1);
        else list.push(channel);
        writeState(state);
        return sendJson(res, 200, stateForUser(state, name));
      }
      return sendJson(res, 404, { error: "غير موجود" });
    } catch (error) {
      return sendJson(res, 400, { error: error.message });
    }
  }

  let filePath = path.join(publicDir, url.pathname === "/" ? "index.html" : url.pathname);
  if (!filePath.startsWith(publicDir)) return res.writeHead(403).end();
  fs.readFile(filePath, (error, content) => {
    if (error) {
      res.writeHead(error.code === "ENOENT" ? 404 : 500);
      return res.end(error.code === "ENOENT" ? "غير موجود" : "خطأ في الخادم");
    }
    const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript" };
    res.writeHead(200, { "Content-Type": (types[path.extname(filePath)] || "application/octet-stream") + "; charset=utf-8" });
    res.end(content);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`شاهد ouss يعمل على http://localhost:${PORT}`);
});
