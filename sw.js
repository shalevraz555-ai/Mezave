// Receives receipts shared to the app from Android (Share menu) and hands them to the page.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "POST" || !u.pathname.endsWith("/share-target")) return;
  e.respondWith((async () => {
    try {
      const fd = await e.request.formData();
      const f = fd.getAll("receipt").find(x => x && x.size);
      if (f) {
        const c = await caches.open("shared-receipt");
        await c.put("shared-file", new Response(f, { headers: { "Content-Type": f.type || "application/octet-stream", "X-Name": encodeURIComponent(f.name || "receipt") } }));
      }
    } catch (err) {}
    return Response.redirect("./?shared=1", 303);
  })());
});
