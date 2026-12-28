type Provider = { provider: string; identity_data?: Record<string, unknown> };
export function accountMethods(identities: Provider[] = []) {
  const google = identities.find(i => i.provider === 'google');
  const raw = google?.identity_data?.picture ?? google?.identity_data?.avatar_url;
  let photo = '';
  if (typeof raw === 'string' && raw.length <= 2048) {
    try {
      const url = new URL(raw);
      if (url.protocol === 'https:' && !url.username && !url.password && !url.port &&
          url.hostname === 'lh3.googleusercontent.com') photo = url.href;
    } catch { /* Metadados opcionais. */ }
  }
  return { google: !!google, email: identities.some(i => i.provider === 'email'), photo };
}

export function portrait(raw: unknown) {
  if (typeof raw !== 'string') return '';
  const pixels = raw.replace(/[\r\n]/g, '');
  return /^[A-Za-z0-9+/]{9216}$/.test(pixels) ? pixels : '';
}

export function cachedAccount(owner: string, raw: string | null) {
  try {
    const data = JSON.parse(raw ?? 'null');
    if (data?.owner === owner && typeof data.handle === 'string' && /^[a-z][a-z0-9_]{2,23}$/.test(data.handle))
      return { handle: data.handle, portrait: portrait(data.portrait), connected: data.connected === true };
  } catch { /* Cache opcional. */ }
  return { handle: '', portrait: '', connected: false };
}

export function canOfferPhoto(photo: string, existing: string, choice: string | null) {
  return !!photo && !existing && !choice;
}
