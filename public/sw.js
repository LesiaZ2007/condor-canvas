// Offline app shell: pages network-first (fall back to cache), built assets cache-first.
const CACHE = "condor-shell-v5";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["/", "/icon-192.png", "/icon.svg", "/favicon.svg"])).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// ---- Share target: Android "Share to Condor Canvas" (links, text, pictures) ----
function openDb(name, version, upgrade) {
  return new Promise((res, rej) => {
    const r = indexedDB.open(name, version);
    r.onupgradeneeded = () => upgrade(r.result);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
const done = (tx) => new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = () => rej(tx.error); });

async function receiveShare(request) {
  const form = await request.formData();
  const files = form.getAll("files").filter((f) => f && typeof f !== "string" && f.type.startsWith("image/"));
  const blobKeys = [];
  if (files.length) {
    // same database and stores as the app (created here if the app hasn't run yet)
    const db = await openDb("condor-canvas", 1, (d) => {
      d.createObjectStore("boards", { keyPath: "id" });
      d.createObjectStore("tabs", { keyPath: "id" });
      d.createObjectStore("items", { keyPath: "id" }).createIndex("byTab", "tabId");
      d.createObjectStore("blobs");
    });
    const tx = db.transaction("blobs", "readwrite");
    for (const f of files) { const k = crypto.randomUUID(); tx.objectStore("blobs").put(f, k); blobKeys.push(k); }
    await done(tx);
  }
  const share = { id: crypto.randomUUID(), title: form.get("title") || undefined, text: form.get("text") || undefined, url: form.get("url") || undefined, blobKeys };
  const sdb = await openDb("condor-share", 1, (d) => d.createObjectStore("pending", { keyPath: "id" }));
  const tx = sdb.transaction("pending", "readwrite");
  tx.objectStore("pending").put(share);
  await done(tx);
  return Response.redirect("/share?received=1", 303);
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method === "POST" && url.origin === self.location.origin && url.pathname === "/share") {
    e.respondWith(receiveShare(req).catch(() => Response.redirect("/share?failed=1", 303)));
    return;
  }
  if (req.method !== "GET") return;
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; })
        .catch(() => caches.match(req).then((r) => r || caches.match("/"))),
    );
    return;
  }
  if (url.pathname.startsWith("/_next/static/") || /\.(png|svg|woff2?)$/.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; })),
    );
  }
});
