// An update can wait through a workout, form edit or recording. No forced reload.
(() => {
  const count = (category) => {
    try {
      const key = 'kynex.diagnostics.' + category;
      localStorage.setItem(key, String(Math.min(1000, Number(localStorage.getItem(key)) + 1)));
    } catch { /* No sensitive payload or exception text is stored. */ }
  };
  window.addEventListener('error', () => count('app'));
  window.addEventListener('unhandledrejection', () => count('async'));
  if (/^#convite=[a-f0-9-]{36}$/i.test(location.hash)) {
    try { sessionStorage.setItem('kynex.invite', location.hash); } catch { /* optional */ }
  }
  if (!('serviceWorker' in navigator)) return;
  const notice = () => {
    if (document.getElementById('kynex-update')) return;
    const element = document.createElement('button');
    element.id='kynex-update';
    element.type='button';
    element.textContent='Atualização pronta. Salve o que estiver fazendo e feche todas as janelas da KYNEX para atualizar. Toque para dispensar.';
    element.style.cssText='position:fixed;z-index:10000;top:max(10px,env(safe-area-inset-top));left:5%;width:90%;padding:14px;background:#502897;color:white;border:none;border-radius:14px;font:15px/1.4 system-ui;';
    element.onclick=()=>element.remove();
    document.body.append(element);
  };
  navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).then(reg=>{
    if(reg.waiting && navigator.serviceWorker.controller)notice();
    reg.addEventListener('updatefound',()=>{
      const next=reg.installing;
      next?.addEventListener('statechange',()=>{
        if(next.state==='installed'&&navigator.serviceWorker.controller)notice();
      });
    });
    let previous=Date.now();
    const check=()=>{
      if(document.hidden||!navigator.onLine||Date.now()-previous<60000)return;
      previous=Date.now();
      reg.update().catch(()=>count('worker'));
    };
    addEventListener('online',check);
    document.addEventListener('visibilitychange',check);
    setInterval(check,30*60000);
  }).catch(()=>count('worker'));
})();
