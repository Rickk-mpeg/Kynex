export const invalidLink = 'Link inválido ou expirado. Solicite outro neste aparelho.';
export const unavailable = 'Sem conexão com o servidor. Tente novamente ou use o perfil local.';
export const invalidName = 'Escolha um usuário válido e não reservado.';
export const taken = 'Esse usuário já está em uso. Escolha outro.';
export const expired = 'Sessão expirada. Saia e entre novamente.';
export const normalizeHandle = (name: string) => name.trim().toLowerCase();
export const validHandle = (name: string) => /^[a-z][a-z0-9_]{2,23}$/.test(name);

export function accessError(e: unknown) {
  const { code, message, status, name } = (e ?? {}) as Record<string, unknown>;
  if (code === 'invalid_credentials') return 'Confira seu e-mail e sua senha.';
  if (code === 'email_not_confirmed') return 'Confirme seu e-mail antes de entrar.';
  if (code === 'weak_password') return 'Escolha uma senha mais forte.';
  if (code === 'same_password') return 'Escolha uma senha diferente da anterior.';
  if (code === '23505' || message === 'taken') return taken;
  if (message === 'invalid_handle') return invalidName;
  if (
    message === 'rate_limit' ||
    status === 429 ||
    code === 'over_email_send_rate_limit' ||
    code === 'over_request_rate_limit'
  )
    return 'Aguarde um minuto antes de tentar novamente.';
  if (code === 'PGRST202' || code === 'PGRST205' || code === '42P01' || code === '42883')
    return 'O servidor ainda não tem a estrutura de contas necessária. Use o perfil local enquanto isso.';
  if (
    status === 401 ||
    message === 'invalid_session' ||
    code === 'PGRST301' ||
    code === 'session_not_found' ||
    code === 'refresh_token_not_found' ||
    code === 'bad_jwt' ||
    name === 'AuthSessionMissingError'
  )
    return expired;
  if (status === 403 || code === '42501') return 'Sua conta não tem permissão para esta operação.';
  if (
    status === 0 ||
    name === 'AbortError' ||
    name === 'AuthRetryableFetchError' ||
    /failed to fetch|network request failed|networkerror|aborterror|load failed/i.test(
      String(message),
    )
  )
    return unavailable;
  return 'O servidor não concluiu a solicitação. Tente novamente.';
}

export function availability(data: { available?: boolean; error?: string } | null) {
  if (data?.error === 'invalid_handle') return invalidName;
  if (data?.available === true) return 'Disponível no momento.';
  if (data?.available === false) return taken;
  return accessError(null);
}

export async function boundedFetch(input: RequestInfo | URL, init: RequestInit = {}) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  const signal =
    init.signal ??
    (typeof Request !== 'undefined' && input instanceof Request ? input.signal : undefined);
  if (signal?.aborted) cancel();
  signal?.addEventListener('abort', cancel);
  const timeout = setTimeout(cancel, 15000);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', cancel);
  }
}

export async function googleAvailable(url: string, key: string, request = boundedFetch) {
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) || !key.startsWith('sb_publishable_'))
    return false;
  try {
    const response = await request(url + '/auth/v1/settings', {
      headers: { apikey: key },
      redirect: 'error',
      cache: 'no-store',
      credentials: 'omit',
    });
    return response.ok && (await response.json())?.external?.google === true;
  } catch {
    return false;
  }
}

export function googleTarget(raw: string, project: string, origin: string, flow: string | null) {
  const target = new URL(raw);
  if (
    !flow ||
    !/^[\w-]{8,64}$/.test(flow) ||
    target.origin !== project ||
    target.username ||
    target.password ||
    target.pathname !== '/auth/v1/authorize' ||
    target.searchParams.get('provider') !== 'google' ||
    target.searchParams.get('code_challenge_method')?.toLowerCase() !== 's256' ||
    !target.searchParams.get('code_challenge') ||
    target.searchParams.get('redirect_to') !== origin + '/conta/?sb_flow_id=' + flow
  )
    throw Error(invalidLink);
  return target.href;
}

export function validReturn(marker: string | null, flowId: string | undefined, now = Date.now()) {
  if (!marker) return true; // Email links also require the SDK's matching PKCE verifier.
  const [id, time] = marker.split('.');
  const age = now - Number(time);
  return !!id && id === flowId && age >= 0 && age < 600000;
}

export function callbackError(url: URL) {
  const fragment = new URLSearchParams(url.hash.slice(1));
  const error = url.searchParams.get('error') || fragment.get('error');
  if (error === 'access_denied') return 'Entrada cancelada. Você pode tentar novamente.';
  if (
    error ||
    fragment.has('access_token') ||
    fragment.has('refresh_token') ||
    url.searchParams.has('error_code')
  )
    return invalidLink;
  return '';
}
