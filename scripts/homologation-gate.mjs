import assert from 'node:assert/strict';

const site = 'https://kynex.hcordeirobrito.workers.dev';
const access = 'https://shy-leaf-7dad.cloudflareaccess.com';
const backend = 'https://ujjanxahcznhbwvvwcgx.supabase.co';
const candidate = '0.6.0-alpha.1';

// Distinct channel. Never interprets a pending legal review as approval.
export function releaseChannel({ version, env, pending }) {
  if (env.KYNEX_FINAL_RELEASE === '1') {
    assert.notEqual(env.KYNEX_HOMOLOGATION, '1', 'Canais de release incompatíveis');
    assert.ok(!pending, 'Revisão jurídica pendente: lançamento público bloqueado');
    return 'public';
  }
  if (env.KYNEX_HOMOLOGATION === '1') {
    assert.equal(version, candidate, 'Homologação restrita autorizada somente para 0.6A');
    assert.ok(pending, 'Revisão pendente deve permanecer explícita na homologação');
    return 'restricted';
  }
  if (env.GITHUB_REF === 'refs/heads/main') {
    assert.ok(!pending, 'Revisão jurídica pendente: lançamento público bloqueado');
    return 'public';
  }
  return 'preview';
}

export async function verifyHomologation({ env, request = fetch }) {
  const get = (url, options = {}) => request(url, {
    redirect: 'manual',
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
    ...options,
  });
  for (const route of ['/', '/sw.js', '/boot.js', '/social/', '/conta/']) {
    const response = await get(site + route);
    assert.ok([302, 303, 307, 308].includes(response.status), 'Cloudflare Access não protege ' + route);
    const location = new URL(response.headers.get('location') || '');
    assert.equal(location.origin, access, 'Destino Access inesperado');
    assert.ok(location.pathname.startsWith('/cdn-cgi/access/login/'), 'Redirecionamento Access inválido');
  }
  for (const route of ['/privacidade/', '/termos/', '/release.json']) {
    const response = await get(site + route);
    assert.equal(response.status, 200, 'Página institucional inacessível: ' + route);
  }
  assert.equal(env.EXPO_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/, ''), backend, 'Projeto Supabase inesperado');
  const key = env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  assert.ok(key && /^sb_publishable_[A-Za-z0-9_-]+$/.test(key), 'Chave publicável não configurada');
  const response = await get(backend + '/rest/v1/rpc/homologation_status', {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: '{}',
  });
  assert.equal(response.status, 200, 'Não foi possível verificar admissão Supabase');
  const status = await response.json();
  assert.deepEqual(status, { enabled: true, admitted: 6 }, 'Admissão Supabase inesperada');
  console.log('Homologação verificada: Cloudflare Access e seis contas no Supabase');
}
