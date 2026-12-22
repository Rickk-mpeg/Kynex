import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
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
    auth: {
      storageKey: sessionKey,
      flowType: 'pkce',
      detectSessionInUrl: false,
      autoRefreshToken: false,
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
