/* Service Worker — بکتست استراتژی
   هر بار index.html را عوض کردی، عدد VERSION را یکی زیاد کن تا نسخه جدید روی گوشی‌ها بیاید. */
const VERSION = "v10";
const CORE = "fxbt-core-" + VERSION;
const EXTRA = "fxbt-extra";            // فونت، کتابخانه اکسل و ... (بین نسخه‌ها می‌ماند)
const CORE_FILES = ["./", "./index.html", "./manifest.webmanifest",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/maskable-192.png",
  "./icons/maskable-512.png", "./icons/apple-touch-icon.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CORE).then(c => c.addAll(CORE_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith("fxbt-core-") && k !== CORE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // اسکریپت تلگرام: اگر آفلاین بود، خالی برگردان تا اپ معطل نشود
  if (url.hostname === "telegram.org") {
    e.respondWith(fetch(req).catch(() => new Response("", { headers: { "Content-Type": "text/javascript" } })));
    return;
  }

  // فایل‌های خود اپ: اول شبکه (برای آپدیت)، اگر نبود از کش
  if (url.origin === location.origin) {
    e.respondWith((async () => {
      try {
        const net = await Promise.race([
          fetch(req),
          new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), req.mode === "navigate" ? 4000 : 8000))
        ]);
        if (net && net.ok) { const c = await caches.open(CORE); c.put(req, net.clone()); }
        return net;
      } catch (err) {
        const hit = await caches.match(req, { ignoreSearch: true });
        if (hit) return hit;
        if (req.mode === "navigate") { const idx = await caches.match("./index.html"); if (idx) return idx; }
        return Response.error();
      }
    })());
    return;
  }

  // فونت گوگل، کتابخانه اکسل و ...: از کش بده و پشت صحنه تازه کن
  e.respondWith((async () => {
    const c = await caches.open(EXTRA);
    const hit = await c.match(req);
    const fresh = fetch(req).then(r => { if (r && (r.ok || r.type === "opaque")) c.put(req, r.clone()); return r; }).catch(() => null);
    return hit || (await fresh) || Response.error();
  })());
});
