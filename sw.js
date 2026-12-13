/* 饮食记录 · 极简离线缓存：网络优先，跨域 API 不缓存 */
const PUBLISHED = location.origin === "https://karachends.github.io" && /^\/dietlog(?:\/|$)/.test(location.pathname);
const CACHE_PREFIX = PUBLISHED ? "dietlog-v" : "dietlog-lite-v";
const CACHE = PUBLISHED ? "dietlog-v44" : "dietlog-lite-v29";
// Essential icons are embedded in HTML; large food atlases are cached on demand.
const ASSETS = ["./", "./index.html", "./manifest.webmanifest?v=1.0.10", "./ui-v1.css?v=1.0.10", "./design-system.css?v=1.0.10", "./energy-progress.js?v=1.0.10", "./exercise-policy.js?v=1.0.10", "./form-controls.js?v=1.0.10", "./form-controls.css?v=1.0.10", "./ui-inputs.js?v=1.0.10"];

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
  const isHTML = req.mode === "navigate" || (req.headers.get("accept") || "").includes("text/html");
  const isImage = req.destination === "image" || /\.(?:webp|png|jpe?g|svg)$/i.test(url.pathname);
  const usable = res => res && res.ok && (!isImage || /^image\//i.test(res.headers.get("content-type") || ""));
  // Images must never receive the offline HTML shell or cache a failed deployment response.
  const cached = async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req);
    if (usable(hit)) return hit;
    if (hit) await cache.delete(req);
    if (isHTML) return await cache.match("./index.html") || Response.error();
    return Response.error();
  };
  e.respondWith((async () => {
    // Versioned image URLs are immutable: an existing image must render without a network wait.
    if (isImage) {
      const hit = await cached();
      if (hit.type !== "error") return hit;
    }
    let res;
    try { res = await fetch(req, isHTML ? { cache:"no-store" } : undefined); }
    catch { return cached(); }
    if (!usable(res)) {
      const hit = await cached();
      return hit.type === "error" ? (isImage ? Response.error() : res) : hit;
    }
    const copy = res.clone();
    e.waitUntil(caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {}));
    return res;
  })());
});
