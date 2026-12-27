// No auth data, messages or URLs in diagnostic counters.
function recordFailure(kind) {
  try {
    const key = 'kynex.diagnostic.' + kind;
    localStorage.setItem(key, String(Math.min(9999, (Number(localStorage.getItem(key)) || 0) + 1)));
  } catch {
    /* Private storage can be unavailable. */
  }
}
addEventListener('error', () => recordFailure('runtime'));
addEventListener('unhandledrejection', () => recordFailure('promise'));
if (/^#convite=[a-f0-9-]{36}$/i.test(location.hash)) {
  try {
    sessionStorage.setItem('kynex.invite', location.hash);
  } catch {
    /* Optional invite. */
  }
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker
    .register('/sw.js', { updateViaCache: 'none' })
    .then((registration) => {
      function notice() {
        if (
          !registration.waiting ||
          !navigator.serviceWorker.controller ||
          document.getElementById('kynex-update')
        )
          return;
        const box = document.createElement('aside');
        box.id = 'kynex-update';
        box.setAttribute('role', 'status');
        box.style.cssText =
          'position:fixed;z-index:10000;top:env(safe-area-inset-top,0);left:0;right:0;padding:14px;background:#301b54;color:white;font:16px/1.35 system-ui;text-align:center';
        box.textContent =
          'Atualização pronta. Salve seus dados e termine a atividade. Depois feche todas as janelas da KYNEX e abra de novo. ';
        const dismiss = document.createElement('button');
        dismiss.style.cssText =
          'font:inherit;border-radius:12px;border:0;padding:8px 16px;color:#301b54;background:white';
        dismiss.textContent = 'Entendi';
        dismiss.onclick = () => box.remove();
        box.append(dismiss);
        document.body.append(box);
      }
      let lastCheck = 0;
      function watch() {
        registration.installing?.addEventListener('statechange', () => setTimeout(notice, 100));
        notice();
      }
      registration.addEventListener('updatefound', watch);
      const check = () => {
        if (document.hidden || !navigator.onLine || Date.now() - lastCheck < 60000) return;
        lastCheck = Date.now();
        registration.update().catch(() => recordFailure('update'));
      };
      addEventListener('online', check);
      document.addEventListener('visibilitychange', check);
      setInterval(check, 30 * 60 * 1000);
      watch();
    })
    .catch(() => recordFailure('offline'));
}
