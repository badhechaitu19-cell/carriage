const version = "carriage-shell-0.2.0-alpha.4";
// Pages redirects index.html to the root. A redirected response cannot serve a navigation.
const index = self.registration.scope;
const manifest = new URL("manifest.json", self.registration.scope).href;
const icon = new URL("icon.svg", self.registration.scope).href;
self.addEventListener("message", (e) => {
  if (e.data === "carriage-version" && e.ports[0]) e.ports[0].postMessage(version);
  if (e.data === "apply") e.waitUntil(self.skipWaiting());
});
self.addEventListener("install", (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      await cache.addAll([index, manifest, icon]);
    })()
  )
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (k.startsWith("carriage-shell-") && k !== version) await caches.delete(k);
      await self.clients.claim();
    })()
  )
);
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  url.search = "";
  url.hash = "";
  const key = url.href;
  if (key !== index && key !== manifest && key !== icon) return;
  const cache = caches.open(version);
  const network = fetch(new Request(key, { cache: "no-store" })).then((r) => {
    if (!r.ok || r.redirected) throw Error("No direct shell response");
    return r;
  });
  e.waitUntil(
    network
      .then((r) => {
        const copy = r.clone();
        return cache.then((c) => c.put(key, copy));
      })
      .catch(() => {})
  );
  e.respondWith(
    (async () => {
      const fallback = async () => (await (await cache).match(key)) || network;
      try {
        return await Promise.race([
          network,
          new Promise((resolve) =>
            setTimeout(() => resolve(fallback().catch(() => Response.error())), 3000)
          )
        ]);
      } catch {
        return fallback();
      }
    })()
  );
});
