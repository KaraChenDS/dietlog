/* 饮食记录 · 极简离线缓存：网络优先，跨域 API 不缓存 */
const PUBLISHED = location.origin === "https://karachends.github.io" && /^\/dietlog(?:\/|$)/.test(location.pathname);
const CACHE_PREFIX = PUBLISHED ? "dietlog-v" : "dietlog-lite-v";
const CACHE = PUBLISHED ? "dietlog-v30" : "dietlog-lite-v15";
const ASSETS = [
                "./assets/food-protein-powder-v1.webp",
                "./assets/health-icons-3d-v1.webp",
                "./assets/food-photos-v2-1.webp",
                "./assets/food-photos-v2-2.webp",
                "./assets/food-photos-v2-3.webp",
                "./assets/food-photos-v2-4.webp",

                "./assets/meal-icons-3d-v1.webp",
                "./assets/food-atlas-v1.webp",
                "./icons/ui/heart.svg",
                "./icons/ui/trash.svg",
                "./icons/ui/image.svg",
                "./icons/ui/bookmark-simple.svg",
                "./icons/ui/tennis-ball.svg",
                "./icons/ui/racquet.svg",
                "./icons/ui/stairs.svg",
                "./icons/ui/person-simple-swim.svg",
"./", "./index.html", "./manifest.webmanifest",
                "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-180.png",
                "./icons/ui/bicycle.svg",
                "./icons/ui/person-simple-walk.svg",
                "./icons/ui/person-arms-spread.svg",

                "./icons/ui/apple.svg",
                "./icons/ui/arrow-left.svg",
                "./icons/ui/arrow-right.svg",
                "./icons/ui/barbell.svg",
                "./icons/ui/bowl-food.svg",
                "./icons/ui/bread.svg",
                "./icons/ui/calendar-dots.svg",
                "./icons/ui/camera.svg",
                "./icons/ui/carrot.svg",
                "./icons/ui/check.svg",
                "./icons/ui/cooking-pot.svg",
                "./icons/ui/drop.svg",
                "./icons/ui/fork-knife.svg",
                "./icons/ui/gear.svg",
                "./icons/ui/magnifying-glass.svg",
                "./icons/ui/person-simple-run.svg",
                "./icons/ui/plus.svg",
                "./icons/ui/ruler.svg",
                "./icons/ui/scales.svg",
                "./icons/ui/sun.svg",
                "./icons/ui/x.svg"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks =>
    Promise.all(ks.filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE).map(k => caches.delete(k)))
  ).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // 不缓存跨域 API（识图 / 同步）—— 交给浏览器直连
  if (url.origin !== location.origin) return;
  // HTML 导航必须绕开 HTTP 缓存：GitHub Pages 给 HTML 设了 max-age=600，
  // 否则推送新版本后最长 10 分钟仍可能拿到旧页面。
  const isHTML = req.mode === "navigate" || (req.headers.get("accept") || "").includes("text/html");
  e.respondWith(
    fetch(req, isHTML ? { cache:"no-store" } : undefined).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match(req).then(r => r || caches.match("./index.html")))
  );
});
