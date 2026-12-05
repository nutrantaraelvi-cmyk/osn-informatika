self.addEventListener('install', (peristiwa) => {
  peristiwa.waitUntil((async () => {
    const cache = await caches.open(NAMA_CACHE);
    await cache.addAll(ASET_OFFLINE.map((url) => new Request(url, { cache: 'reload' })));
  })());
});

self.addEventListener('activate', (peristiwa) => {
  peristiwa.waitUntil((async () => {
    const namaCache = await caches.keys();
    await Promise.all(namaCache
      .filter((nama) => nama.startsWith('osnk-') && nama !== NAMA_CACHE)
      .map((nama) => caches.delete(nama)));
    await self.clients.claim();
  })());
});

const asetOffline = new Set(ASET_OFFLINE);

self.addEventListener('fetch', (peristiwa) => {
  const { request: permintaan } = peristiwa;
  const url = new URL(permintaan.url);
  if (permintaan.method !== 'GET' || url.origin !== self.location.origin) return;

  // Versi HTML dan aset harus sama sampai service worker baru mengambil kendali.
  const alamat = permintaan.mode === 'navigate' ? '/index.html' : url.pathname;
  if (!asetOffline.has(alamat)) return;

  peristiwa.respondWith((async () => {
    const cache = await caches.open(NAMA_CACHE);
    return (await cache.match(alamat)) ?? fetch(permintaan);
  })());
});
