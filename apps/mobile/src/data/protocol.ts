export const callback = 'kynex://auth';

export function parseCallback(input: string) {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return null;
  }
  if (
    url.protocol !== 'kynex:' ||
    url.host !== 'auth' ||
    url.username ||
    url.password ||
    (url.pathname && url.pathname !== '/') ||
    url.hash
  )
    return null;
  const code = url.searchParams.get('code');
  const flowId = url.searchParams.get('sb_flow_id') ?? undefined;
  if (
    url.searchParams.getAll('sb_flow_id').length > 1 ||
    url.searchParams.has('error_code') ||
    !code ||
    url.searchParams.getAll('code').length !== 1 ||
    url.searchParams.has('error')
  )
    return null;
  return { code, flowId };
}

export function validConfig(url: string, key: string, debug: boolean) {
  const local = debug && /^http:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2):54321$/.test(url);
  return (
    (local || /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)) && key.startsWith('sb_publishable_')
  );
}

export function networkAvailable(connected?: boolean, reachable?: boolean) {
  return connected !== false && reachable !== false;
}

// A expiração limita as operações remotas. O cache local exige a mesma conta.
export function matchesSession(raw: string | null, owner: string) {
  if (!raw) return false;
  try {
    const session = JSON.parse(raw);
    return session?.user?.id === owner && !!session.refresh_token && !!session.access_token;
  } catch {
    return false;
  }
}

export function webCallback(link: string, origin: string) {
  try {
    const url = new URL(link);
    if (
      url.origin !== origin ||
      url.username ||
      url.password ||
      url.hash ||
      !['/conta/', '/conta'].includes(url.pathname)
    )
      return null;
    return parseCallback('kynex://auth' + url.search);
  } catch {
    return null;
  }
}
