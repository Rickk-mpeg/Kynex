// Activate only when the previous app windows have closed.
self.addEventListener('install', (event) =>
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((path) => new Request(path, { cache: 'reload' })))),
  ),
);
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith('kynex-') && key !== CACHE) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('fetch', (event) => {
  const req = event.request,
    url = new URL(req.url);
  // Reutilizar só o HTML público. Não gravar parâmetros de navegação nem respostas da API.
  const socialRoute = req.mode === 'navigate' && /^\/social\/?$/.test(url.pathname) &&
    [...url.searchParams.keys()].every(key => ['aba','grupo','conversa','area','evento'].includes(key));
  if (
    req.method !== 'GET' ||
    url.origin !== location.origin ||
    (url.search && !socialRoute) ||
    req.headers.has('authorization')
  )
    return;
  const path =
    req.mode === 'navigate' &&
    /^\/(conta|atividades|agenda|personal|social|loja|perfil|configuracoes|recuperacao|progressao|ofensiva|ofensiva-amigos|notificacoes)?\/?$/.test(
      url.pathname,
    )
      ? '/'
      : url.pathname;
  if (!FILES.includes(path)) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => (await cache.match(path)) || fetch(req)),
  );
});
