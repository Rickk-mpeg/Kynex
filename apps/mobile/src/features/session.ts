import { accountMethods, cachedAccount } from '../data/account';
import {
  accessError,
  callbackError,
  expired,
  invalidLink,
  normalizeHandle,
  validReturn,
  unavailable,
} from '../data/access';
import { prepareCloud, eraseCloudCache } from '../data/cloud';
import { socialOwner } from '../social/identity';
import { demo } from './demo';
import { syncProfile } from '../data/profile';
import { useSyncExternalStore } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import * as Network from 'expo-network';
import * as SecureStore from '../data/credentials';
import { openLocal } from '../data/openLocal';
import { localStore, migrate, type Account, type Theme, type BodyStyle } from '../data/local';
import {
  webCallback,
  callback,
  matchesSession,
  networkAvailable,
  parseCallback,
} from '../data/protocol';
import {
  configured,
  oauthKey,
  startGoogle,
  ownerKey,
  recoveryKey,
  remote,
  sessionKey,
} from '../data/remote';

const demoId = 'demo-local';

type State = {
  identity?: ReturnType<typeof cachedAccount>;
  emailPending?: boolean;
  methods?: ReturnType<typeof accountMethods>;
  ready: boolean;
  busy: boolean;
  loadingProfile: boolean;
  online: boolean;
  recovery: boolean;
  account: Account | null;
  error: string;
  notice: string;
};

let state: State = {
  ready: false,
  busy: false,
  loadingProfile: false,
  online: true,
  recovery: false,
  account: null,
  error: '',
  notice: '',
};
let store: ReturnType<typeof localStore>;
export function trainingDatabase() {
  return store.db;
}

const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function useSession() {
  return useSyncExternalStore(subscribe, () => state);
}
function patch(changes: Partial<State>) {
  if ('account' in changes && changes.account?.id !== state.account?.id) {
    state = { ...state, identity: undefined, methods: undefined, emailPending: undefined };
    const owner = changes.account?.id;
    if (owner && !demo && Platform.OS === 'web') {
      try { state.identity = cachedAccount(owner, localStorage.getItem(ownerKey + '.profile.' + owner)); }
      catch { /* Sem cache. */ }
    }
  }
  state = { ...state, ...changes };
  socialOwner(state.account?.id);
  listeners.forEach((listener) => listener());
}

const offline = 'Conecte-se à internet para acessar sua conta.';
export function refreshLocal(owner: string) {
  if (state.account?.id === owner) patch({ account: store.read(owner) });
}

export function googleLogin() {
  return run(async () => {
    if (state.account || !state.online || demo || Platform.OS !== 'web') return;
    if (!(await startGoogle())) patch({ notice: 'Entrada com Google indisponível no momento.' });
  });
}

// Serializa o retorno dos links, a reconexão e as ações do usuário.
let queue = Promise.resolve();
function run(action: () => Promise<void>, background = false) {
  queue = queue.then(async () => {
    patch(background ? { busy: true } : { busy: true, error: '', notice: '' });
    try {
      await action();
    } catch (error) {
      patch({ error: accessError(error) });
    } finally {
      patch({ busy: false, loadingProfile: false });
    }
  });
  return queue;
}

async function enter(id: string, recovery = false) {
  if (recovery) await SecureStore.setItemAsync(recoveryKey, id);
  else await SecureStore.deleteItemAsync(recoveryKey);
  await SecureStore.setItemAsync(ownerKey, id);
  const account = store.read(id);
  patch({
    account,
    recovery,
    loadingProfile: !account.profile && !recovery,
    error: '',
    notice: '',
  });
  if (!recovery) await sync();
}

export function cacheIdentity(owner: string, handle: string, connected: boolean, portrait?: string) {
  if (owner !== state.account?.id || state.recovery || demo) return;
  const raw = JSON.stringify({ owner, handle, connected, portrait });
  patch({ identity: cachedAccount(owner, raw) });
  if (Platform.OS === 'web') {
    try { localStorage.setItem(ownerKey + '.profile.' + owner, raw); }
    catch { /* A foto continua disponível na conta. */ }
  }
}

export async function readIdentity(owner: string) {
  if (owner !== state.account?.id || state.recovery || demo || !state.online) return;
  const { data, error } = await remote().rpc('account_identity', { op: 'get' });
  if (!error && data?.owner === owner) cacheIdentity(owner, data.handle, data.connected, data.portrait);
}

async function sync() {
  const account = state.account;
  if (demo || !account || state.recovery || !state.online || !configured) return;
  const client = remote();
  const { data, error } = await client.auth.getUser();
  if (error || data.user?.id !== account.id) {
    if (error && ![400, 401, 403, 404].includes(error.status ?? 0)) {
      patch({ error: unavailable });
      return;
    }
    patch({ account: null, error: 'Sessão encerrada. Entre novamente.' });
    await SecureStore.deleteItemAsync(ownerKey);
    await SecureStore.deleteItemAsync(sessionKey);
    return;
  }
  if (state.account?.id !== account.id) return;
  patch({ methods: accountMethods(data.user.identities), emailPending: !!data.user.new_email });
  const profile = await syncProfile(client, account.id, account.pending ? account.profile : null);
  if (state.account?.id !== account.id) return;
  if (profile) {
    store.save(profile, false);
    patch({ account: store.read(account.id), error: '' });
    await readIdentity(account.id);
  } else if (account.profile) {
    patch({ error: 'Perfil remoto não encontrado. A cópia deste aparelho foi preservada.' });
  }
}

export function retrySync() {
  return run(sync);
}

async function openLink(link: string) {
  if (!configured) return;
  const params = Platform.OS === 'web' ? webCallback(link, location.origin) : parseCallback(link);
  if (Platform.OS === 'web') {
    const url = new URL(link);
    if (url.origin !== location.origin || !['/conta/', '/conta'].includes(url.pathname)) return;
    const problem = callbackError(url);
    if (!problem && !url.searchParams.has('code') && !new URLSearchParams(url.hash.slice(1)).has('message')) return;
    history.replaceState(history.state, '', '/conta/');
    // A verification link can arrive in another tab or with a different owner.
    // Clear sensitive parameters, but never exchange it over a live session.
    if (state.account) {
      patch({ notice: problem || 'Sua sessão foi mantida. Confira a troca de e-mail no perfil. Para recuperar a senha, saia e solicite um novo link.' });
      return;
    }
    const pending = localStorage.getItem(oauthKey);
    localStorage.removeItem(oauthKey);
    if (problem || !params || !validReturn(pending, params.flowId)) {
      patch({ error: problem || invalidLink });
      return;
    }
  }
  if (state.account) return;
  if (Platform.OS !== 'web' && !link.startsWith('kynex:')) return;
  if (Platform.OS === 'web' && params) {
    localStorage.setItem('kynex.email', 'enabled');
  }

  if (!params || !state.online) {
    patch({ error: state.online ? invalidLink : offline });
    return;
  }
  const { data, error } = await remote().auth.exchangeCodeForSession(params.code, {
    flowId: params.flowId,
  });
  if (error || !data.session) {
    patch({ error: invalidLink });
    return;
  }
  await enter(data.session.user.id, 'redirectType' in data && data.redirectType === 'recovery');
}

export function initialize() {
  return run(async () => {
    const db = await openLocal(demo ? 'kynex-demo.db' : 'kynex.db');
    migrate(db);
    prepareCloud(db);
    store = localStore(db);
    if (demo) {
      if (Platform.OS === 'web' && configured &&
          db.getFirstSync("SELECT 1 FROM cloud_import WHERE source='demo-local'")) {
        localStorage.setItem('kynex.email','enabled');
        location.replace('/conta/');
        return;
      }
      patch({ ready: true, account: store.read(demoId) });
      return;
    }
    const id = await SecureStore.getItemAsync(ownerKey);
    const recovery = await SecureStore.getItemAsync(recoveryKey);
    const network = await Network.getNetworkStateAsync().catch(() => null);
    const online = networkAvailable(network?.isConnected, network?.isInternetReachable);
    const account =
      id && configured && matchesSession(await SecureStore.getItemAsync(sessionKey), id)
        ? store.read(id)
        : null;
    patch({
      ready: true,
      account,
      online,
      recovery: !!account && recovery === id,
      loadingProfile: !!account && !account.profile && online && recovery !== id,
    });
    const link = Platform.OS === 'web' ? location.href : await Linking.getInitialURL();
    if (link) await openLink(link);
    if (account) await sync();
  });
}

export function observe() {
  if (demo) return;
  const auth = configured
    ? remote().auth.onAuthStateChange((event) => {
        if (event === 'SIGNED_OUT' && state.account) {
          patch({ account: null, recovery: false, error: 'Sessão encerrada. Entre novamente.' });
          void SecureStore.deleteItemAsync(ownerKey);
        }
      })
    : undefined;
  const link = Linking.addEventListener('url', (event) => run(() => openLink(event.url), true));
  const network = Network.addNetworkStateListener((event) => {
    const online = networkAvailable(event.isConnected, event.isInternetReachable);
    if (state.online === online) return;
    patch({ online });
    if (online && state.account) run(sync, true);
  });
  const app = AppState.addEventListener('change', (status) => {
    if (status === 'active' && state.account) run(sync, true);
  });
  return () => {
    auth?.data.subscription.unsubscribe();
    link.remove();
    network.remove();
    app.remove();
  };
}

export type Mode = 'login' | 'signup' | 'forgot' | 'reset';
export function authenticate(mode: Mode, email: string, password: string) {
  return run(async () => {
    if (demo) return;
    if (!state.online) return patch({ error: offline });
    if (state.account && mode !== 'reset') return;
    if (Platform.OS === 'web') localStorage.removeItem(oauthKey);
    const auth = remote().auth;
    const redirect = Platform.OS === 'web' ? location.origin + '/conta/' : callback;
    if (mode === 'forgot') {
      const { error } = await auth.resetPasswordForEmail(email, { redirectTo: redirect });
      if (error) throw error;
      return patch({
        notice: 'Se houver uma conta, abra o link enviado por e-mail neste aparelho.',
      });
    }
    if (mode === 'reset') {
      if (!state.recovery || !state.account) return patch({ error: invalidLink });
      const { error } = await auth.updateUser({ password });
      if (error) throw error;
      await SecureStore.deleteItemAsync(recoveryKey);
      patch({ recovery: false, loadingProfile: !state.account.profile, notice: 'Senha alterada.' });
      await sync();
      return;
    }
    const { data, error } =
      mode === 'signup'
        ? await auth.signUp({ email, password, options: { emailRedirectTo: redirect } })
        : await auth.signInWithPassword({ email, password });
    if (error?.code === 'user_already_exists' || error?.code === 'email_exists')
      return patch({ notice: 'Se o cadastro puder ser concluído, confira seu e-mail.' });
    if (error) throw error;
    if (!data.session) {
      return patch({ notice: 'Verifique seu e-mail e abra o link de confirmação neste aparelho.' });
    }
    await enter(data.session.user.id);
  });
}

export function dismissMessage() {
  patch({ error: '', notice: '' });
}

export function selectTheme(theme: Theme) {
  const account = state.account;
  if (!account) return;
  try {
    store.theme(account.id, theme);
    patch({ account: { ...account, theme } });
  } catch {
    patch({ error: 'Não foi possível salvar o tema neste aparelho.' });
  }
}

export function finishProfile(name: string, handle = '') {
  return run(async () => {
    if (!state.account || state.recovery || state.account.profile) return;
    const { id, theme } = state.account;
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const profile = { id, display_name: name.trim(), timezone };
    if (demo) {
      store.save(profile, false, theme, true);
    } else {
      if (!state.online) return patch({ error: offline });
      const client = remote();
      const user = await client.auth.getUser();
      if (user.error) throw user.error;
      if (user.data.user?.id !== id || state.account?.id !== id) return patch({ error: expired });
      const { data, error } = await client.rpc('finish_profile', {
        expected: id,
        candidate: normalizeHandle(handle),
        display_label: profile.display_name,
        zone: timezone,
      });
      if (error) throw error;
      if (data?.error) return patch({ error: accessError({ message: data.error }) });
      if (state.account?.id !== id || data?.id !== id || !data.display_name || !data.timezone)
        return patch({ error: accessError(null) });
      store.save(
        { id, display_name: data.display_name, timezone: data.timezone },
        false,
        theme,
        true,
      );
    }
    refreshLocal(id);
    if (!demo) await readIdentity(id);
  });
}

export async function renameProfile(owner: string, name: string) {
  let saved = false;
  await run(async () => {
    if (!state.online || state.recovery || state.account?.id !== owner || demo || !name.trim())
      return;
    const { data, error } = await remote()
      .from('profiles')
      .update({ display_name: name.trim() })
      .eq('id', owner)
      .select('id,display_name,timezone')
      .single();
    if (error) throw error;
    if (state.account?.id !== owner || data?.id !== owner) return patch({ error: expired });
    store.save(data, false);
    refreshLocal(owner);
    saved = true;
    patch({ notice: 'Nome atualizado.' });
  });
  return saved;
}

export function logout() {
  return run(async () => {
    const id = state.account?.id;
    if (!id) return;
    if (demo) {
      const files = store.db.getAllSync<{ path: string }>(
        'SELECT path FROM photo_assets WHERE owner=?',
        demoId,
      );
      store.clear(demoId, true);
      if (files.length) {
        const { erase } = await import('../photos/storage');
        await Promise.all(files.map((f) => erase(f.path)));
      }
      patch({ account: store.read(demoId) });
      return;
    }
    await SecureStore.deleteItemAsync(ownerKey);
    patch({ account: null, recovery: false });
    try {
      // Keep the owner-scoped offline profile and pending work for the next verified login.
      if (state.online) {
        const { error } = await remote().auth.signOut({ scope: 'local' });
        if (error) patch({ notice: 'Você saiu deste aparelho. A revogação no servidor falhou.' });
      }
    } finally {
      // O SDK usa o mesmo armazenamento para recarregar a sessão.
      await SecureStore.deleteItemAsync(sessionKey);
      await SecureStore.deleteItemAsync(recoveryKey);
    }
  });
}

export function chooseBody(body: BodyStyle) {
  const { account } = state;
  if (!account) return;
  try {
    store.body(account.id, body);
    patch({ account: { ...account, body } });
  } catch {
    patch({ error: 'Não foi possível salvar a representação.' });
  }
}

export function deleteAccount(owner: string) {
  return run(async () => {
    if (!state.online || state.account?.id !== owner || demo || state.recovery) return;
    const { data, error } = await remote().rpc('account_data', {
      operation: 'delete',
      expected: owner,
    });
    if (error || !data?.removed)
      return patch({
        error: 'Para excluir a conta, saia e entre novamente. Confirme em até cinco minutos.',
      });
    patch({ account: null, recovery: false, notice: 'Conta excluída.' });
    if (Platform.OS === 'web') {
      localStorage.removeItem(ownerKey + '.profile.' + owner);
      localStorage.removeItem('kynex.photoChoice.' + owner);
    }
    await Promise.all(
      [ownerKey, recoveryKey, sessionKey].map((key) => SecureStore.deleteItemAsync(key)),
    );
    const files = store.db.getAllSync<{ path: string }>(
      'SELECT path FROM photo_assets WHERE owner=?',
      owner,
    );
    store.clear(owner, true);
    eraseCloudCache(store.db, owner);
    if (files.length) {
      const { erase } = await import('../photos/storage');
      await Promise.all(files.map((f) => erase(f.path)));
    }
  });
}
