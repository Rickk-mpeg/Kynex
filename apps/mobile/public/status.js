// Public, same-origin probe. A cached shell is not proof of a live backend.
const state = document.getElementById('app-status');
const detail = document.getElementById('app-detail');
const clock = document.getElementById('checked-at');
const check = document.getElementById('check');

async function probe() {
  check.disabled = true;
  state.textContent = 'Verificando…';
  detail.textContent = 'Consultando a resposta atual do aplicativo.';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    // Query deliberately bypasses the KYNEX service worker's public asset cache.
    const response = await fetch('/release.json?status=' + Date.now(), {
      signal: controller.signal, cache: 'no-store', credentials: 'omit',
    });
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json'))
      throw new Error('Resposta inválida');
    const { version, build } = await response.json();
    if (typeof version !== 'string' || !/^\d+\.\d+\.\d+(?:-[a-z0-9.-]+)?$/i.test(version) ||
        typeof build !== 'string' || !/^[a-f0-9]{7,12}$/.test(build))
      throw new Error('Metadados inválidos');
    state.textContent = 'Resposta recebida';
    detail.textContent = 'Versão ' + version + ' · build ' + build + '. Só a entrega web foi consultada.';
  } catch {
    state.textContent = 'Não foi possível verificar';
    detail.textContent = 'A rede ou a resposta não pôde ser confirmada a partir deste aparelho. Isso não comprova uma falha geral.';
  } finally {
    clearTimeout(timeout);
    clock.textContent = 'Tentativa: ' + new Date().toLocaleString('pt-BR') + ' (horário do aparelho).';
    check.disabled = false;
  }
}
check.addEventListener('click', probe);
void probe();
