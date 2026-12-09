// Receives receipts shared to the app from Android (Share menu) and hands them to the page.
// Also keeps a copy of the app files so it opens fast and works with a weak connection.
const CACHE = "mezave-app-v1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("mezave-app-") && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
const withTimeout = (p, ms) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error("timeout")), ms); p.then(v => { clearTimeout(t); res(v); }, e => { clearTimeout(t); rej(e); }); });
self.addEventListener("fetch", e => {
  const req = e.request, u = new URL(req.url);
  if (req.method === "POST" && u.pathname.endsWith("/share-target")) {
    e.respondWith((async () => {
      try {
        const fd = await req.formData();
        const f = fd.getAll("receipt").find(x => x && x.size);
        if (f) {
          const c = await caches.open("shared-receipt");
          await c.put("shared-file", new Response(f, { headers: { "Content-Type": f.type || "application/octet-stream", "X-Name": encodeURIComponent(f.name || "receipt") } }));
        }
      } catch (err) {}
      return Response.redirect("./?shared=1", 303);
    })());
    return;
  }
  if (req.method !== "GET") return;
  // The page itself: newest version when the network answers quickly, otherwise the saved copy.
  if (req.mode === "navigate" && u.origin === location.origin) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE), key = u.origin + u.pathname;
      try {
        const r = await withTimeout(fetch(req), 2500);
        if (r && r.ok) c.put(key, r.clone());
        return r;
      } catch (err) {
        return (await c.match(key)) || (await c.match(key.replace(/[^/]*$/, ""))) || fetch(req);
      }
    })());
    return;
  }
  // Libraries and fonts: saved after first use, refreshed in the background.
  const lib = u.hostname === "www.gstatic.com" || u.hostname === "cdn.jsdelivr.net" || u.hostname === "fonts.googleapis.com" || u.hostname === "fonts.gstatic.com";
  if (lib) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE), hit = await c.match(req);
      const net = fetch(req).then(r => { if (r && (r.ok || r.type === "opaque")) c.put(req, r.clone()); return r; }).catch(() => null);
      if (hit) { e.waitUntil(net); return hit; }
      return (await net) || Response.error();
    })());
  }
});
