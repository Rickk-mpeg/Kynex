import { boundedFetch, googleAvailable, googleTarget } from './access';
import { Platform } from 'react-native';
import { createClient } from '@supabase/supabase-js';
import * as SecureStore from './credentials';
import * as Crypto from 'expo-crypto';
import { validConfig } from './protocol';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
export const configured = validConfig(url, key, __DEV__);
const namespace = configured ? new URL(url).hostname : 'offline';
export const sessionKey = 'kynex-session-' + namespace;
export const ownerKey = 'kynex-owner-' + namespace;
export const recoveryKey = 'kynex-recovery-' + namespace;

// Supabase usa Web Crypto para PKCE. Hermes pode fornecer só parte da API.
function supportPKCE() {
  if (!globalThis.crypto) Object.defineProperty(globalThis, 'crypto', { value: {} });
  if (!crypto.getRandomValues) Object.assign(crypto, { getRandomValues: Crypto.getRandomValues });
  if (!crypto.subtle) {
    Object.assign(crypto, {
      subtle: {
        digest(algorithm: string, data: BufferSource) {
          if (algorithm !== 'SHA-256') throw new Error('Algoritmo indisponível');
          return Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, data);
        },
      },
    });
  }
}

function connect() {
  if (!configured) throw new Error('Configuração ausente');
  supportPKCE();
  return createClient(url, key, {
    global: { fetch: boundedFetch },
    auth: {
      storageKey: sessionKey,
      flowType: 'pkce',
      experimental: { appendPkceFlowIdToRedirects: Platform.OS === 'web' },
      detectSessionInUrl: false,
      autoRefreshToken: true,
      persistSession: true,
      storage: {
        getItem: (name) => SecureStore.getItemAsync(name),
        setItem: (name, value) => SecureStore.setItemAsync(name, value),
        removeItem: (name) => SecureStore.deleteItemAsync(name),
      },
    },
  });
}

let client: ReturnType<typeof connect> | undefined;
export function remote() {
  client ??= connect();
  return client;
}

export const oauthKey = sessionKey + '-google';
export const canUseGoogle = () => googleAvailable(url, key);
export async function startGoogle() {
  if (Platform.OS !== 'web' || !configured || !(await canUseGoogle())) return false;
  const { data, error } = await remote().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: location.origin + '/conta/', skipBrowserRedirect: true },
  });
  if (error) throw error;
  const target = googleTarget(data.url, url, location.origin, data.flowId ?? null);
  localStorage.setItem(oauthKey, data.flowId + '.' + Date.now());
  location.assign(target);
  return true;
}

// One short-lived password check. No browser storage, session listeners shared
// with the main client, or background refresh.
export function isolatedAuth() {
  if (!configured) throw new Error('Configuração ausente');
  supportPKCE();
  return createClient(url, key, {
    global: { fetch: boundedFetch },
    auth: {
      storageKey: sessionKey + '-check-' + Crypto.randomUUID(),
      flowType: 'pkce',
      persistSession: false,
      detectSessionInUrl: false,
      autoRefreshToken: false,
    },
  }).auth;
}
