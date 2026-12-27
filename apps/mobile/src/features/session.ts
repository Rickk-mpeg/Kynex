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
import { configured, ownerKey, recoveryKey, remote, sessionKey } from '../data/remote';

const demoId = 'demo-local';

type State = {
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
  state = { ...state, ...changes };
  socialOwner(state.account?.id);
  listeners.forEach((listener) => listener());
}

const offline = 'Conecte-se à internet para acessar sua conta.';
const invalidLink = 'Link inválido ou expirado. Solicite outro neste aparelho.';
const retry = 'Não foi possível concluir. Verifique a conexão e tente novamente.';

function errorMessage(error: unknown) {
  const code = (error as { code?: string } | null)?.code;
  switch (code) {
    case 'invalid_credentials':
      return 'Confira seu e-mail e sua senha.';
    case 'email_not_confirmed':
      return 'Confirme seu e-mail antes de entrar.';
    case 'weak_password':
      return 'Escolha uma senha mais forte.';
    case 'same_password':
      return 'Escolha uma senha diferente da anterior.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Aguarde um pouco antes de tentar outra vez.';
    default:
      return retry;
  }
}

// Serializa o retorno dos links, a reconexão e as ações do usuário.
let queue = Promise.resolve();
function run(action: () => Promise<void>, background = false) {
  queue = queue.then(async () => {
    patch(background ? { busy: true } : { busy: true, error: '', notice: '' });
    try {
      await action();
    } catch (error) {
      patch({ error: errorMessage(error) });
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

async function sync() {
  const account = state.account;
  if (demo || !account || state.recovery || !state.online || !configured) return;
  const client = remote();
  const { data, error } = await client.auth.getUser();
  if (error || data.user?.id !== account.id) {
    if (error && ![400, 401, 403, 404].includes(error.status ?? 0)) {
      patch({ error: retry });
      return;
    }
    patch({ account: null, error: 'Sessão encerrada. Entre novamente.' });
    await SecureStore.deleteItemAsync(ownerKey);
    await SecureStore.deleteItemAsync(sessionKey);
    return;
  }
  const profile = await syncProfile(client, account.id, account.pending ? account.profile : null);
  if (profile) {
    store.save(profile, false);
    patch({ account: store.read(account.id), error: '' });
  } else if (account.profile) {
    store.removeProfile(account.id);
    patch({ account: store.read(account.id) });
  }
}

export function retrySync() {
  return run(sync);
}

async function openLink(link: string) {
  if (state.account || !configured) return;
  const params = Platform.OS === 'web' ? webCallback(link, location.origin) : parseCallback(link);
  if (Platform.OS === 'web' && !params) return;
  if (Platform.OS !== 'web' && !link.startsWith('kynex:')) return;
  if (Platform.OS === 'web' && params) {
    localStorage.setItem('kynex.email', 'enabled');
  }
  if (Platform.OS === 'web' && params) history.replaceState(null, '', '/conta/');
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
    if (link && !account) await openLink(link);
    else await sync();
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
    if (!demo) {
      if (!state.online) return patch({ error: offline });
      const { data, error } = await remote().rpc('account_identity', {
        op: 'claim',
        candidate: handle,
      });
      if (error) throw error;
      if (data?.error)
        return patch({
          error:
            data.error === 'taken'
              ? 'Esse usuário já está em uso. Escolha outro.'
              : 'Escolha um usuário válido e não reservado.',
        });
    }
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    store.save({ id, display_name: name.trim(), timezone }, !demo, theme, true);
    patch({ account: store.read(id) });
    await sync();
  });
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

export function refreshLocal(owner: string) {
  if (state.account?.id === owner) patch({ account: store.read(owner) });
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
