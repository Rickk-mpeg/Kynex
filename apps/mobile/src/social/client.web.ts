import { accountScope, socialKey } from './identity.ts';
export type Pair = {
  id: string;
  name: string;
  status: 'pending' | 'accepted';
  incoming: boolean;
  duo: boolean;
  asked: 'sent' | 'received' | null;
  days: number;
  mine: boolean | null;
  theirs: boolean | null;
};
export type SocialState = {
  community?: boolean;
  sharedStreak?: number | null;
  streaks?: Record<string, number>;
  challenge?: Record<string, { from: string; until: string; people: number }>;
  directory?: boolean;
  portrait?: string;
  portraits?: Record<string, string>;
  pictures?: number[];
  feed?: {
    id: string;
    name: string;
    pair?: string;
    mine: boolean;
    sport: string;
    at: string;
    responses: { pair?: string; mine?: boolean; name: string; text: string | null }[];
  }[];
  me: { code: string; name: string };
  friends: Pair[];
  messages: { id: number; at: string; body: string; mine: boolean }[];
};
export type Action =
  | 'state'
  | 'join'
  | 'login'
  | 'request'
  | 'accept'
  | 'block'
  | 'report'
  | 'remove'
  | 'propose'
  | 'agree'
  | 'stop'
  | 'check'
  | 'send'
  | 'post'
  | 'unpost'
  | 'comment'
  | 'like'
  | 'streak'
  | 'directory'
  | 'avatar'
  | 'photo'
  | 'delete';
const url = process.env.EXPO_PUBLIC_SUPABASE_URL || process.env.EXPO_PUBLIC_SOCIAL_URL;
const publicKey =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.EXPO_PUBLIC_SOCIAL_KEY;
export const enabled = !!(url && publicKey);
const errors: Record<string, string> = {
  invalid_session: 'Chave inválida. Confira a chave pessoal, diferente do código de amizade.',
  pending_limit: 'Você já tem dez pedidos em aberto.',
  registration_limit: 'Muitos cadastros agora. Tente novamente em um minuto.',
  invalid_request: 'Confira o código de amizade e as solicitações existentes.',
  unavailable: 'Esta ação não está mais disponível. Atualize a conversa.',
  rate_limit: 'Limite de envios atingido. Tente mais tarde.',
  invalid_image: 'Imagem inválida.',
};
export async function copyPrivateKey() {
  const secret = localStorage.getItem(socialKey());
  if (!secret) throw Error('unavailable');
  await navigator.clipboard.writeText(secret);
}
export function forget() {
  localStorage.removeItem(socialKey());
}
export function invitation(input: string) {
  const match = /^#convite=([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i.exec(input);
  return match?.[1] ?? '';
}
export async function request(
  action: Action,
  peer?: string,
  value?: string,
  nonce?: string,
): Promise<SocialState | null>;
export async function request(
  action: 'read_photo',
  peer: string,
  value: string,
): Promise<{ rgb: string } | null>;
export async function request(
  action: 'search',
  peer: undefined,
  value: string,
): Promise<{ matches: SocialState['me'][] } | null>;
export async function request(
  action: Action | 'read_photo' | 'search',
  peer?: string,
  value?: string,
  nonce?: string,
) {
  if (!url || !publicKey) throw Error('Social indisponível nesta versão.');
  const key = socialKey();
  if (accountScope() && process.env.EXPO_PUBLIC_SUPABASE_URL) {
    const { remote } = await import('../data/remote');
    const client = remote();
    const session = await client.auth.getSession();
    if (!session.data.session?.access_token || session.data.session.user.id !== accountScope() || key !== socialKey())
      throw Error('Entre novamente.');
    const { data, error } = await client.rpc('account_social', { action, peer, value, nonce })
      .setHeader('Authorization', 'Bearer ' + session.data.session.access_token);
    if (key !== socialKey()) throw Error('Conta alterada.');
    if (error) throw Error(errors[error.message] ?? 'Não foi possível concluir. Tente novamente.');
    return action === 'delete' ? null : data;
  }
  // Existing key holders can still retrieve their migration key. Never issue a second identity.
  if (process.env.EXPO_PUBLIC_SUPABASE_URL && (action === 'login' || action === 'join'))
    throw Error('Entre com sua conta KYNEX.');
  let token = localStorage.getItem(key);
  if (action === 'login') {
    token = value?.trim().toLowerCase() ?? '';
    if (!/^[a-f0-9]{64}$/.test(token)) throw Error(errors.invalid_session);
  }
  if (action === 'request') {
    if (!peer || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(peer))
      throw Error('Cole o código completo, com os traços.');
  }
  if (!token && action === 'join') {
    token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (v) =>
      v.toString(16).padStart(2, '0'),
    ).join('');
    localStorage.setItem(key, token);
  }
  if (!token) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(url + '/rest/v1/rpc/kynex_social', {
      method: 'POST',
      headers: { apikey: publicKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token,
        action: action === 'login' ? 'state' : action,
        peer,
        value: action === 'login' ? undefined : value,
        nonce,
      }),
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: controller.signal,
    });
    const result = await response.json();
    if (key !== socialKey()) throw Error('Conta alterada.');
    if (!response.ok) {
      if (result.message === 'invalid_session' && action === 'state') {
        forget();
        return null;
      }
      if (action === 'join' && result.message === 'registration_limit') forget();
      throw Error(
        errors[result.message] ?? 'Não foi possível concluir. Confira os dados e tente novamente.',
      );
    }
    if (action === 'login') localStorage.setItem(key, token);
    if (action === 'delete') {
      forget();
      return null;
    }
    return result;
  } finally {
    clearTimeout(timer);
  }
}

export type PageMessage = SocialState['messages'][number] & { photo?: boolean };
export async function inbox(
  expected: string,
  conversation?: string,
  older?: number,
  through?: number,
) {
  if (!expected || expected !== accountScope()) throw Error('Entre novamente.');
  const { remote } = await import('../data/remote');
  const client = remote();
  const session = (await client.auth.getSession()).data.session;
  if (!session?.access_token || session.user.id !== expected || accountScope() !== expected) throw Error('Entre novamente.');
  const { data, error } = await client.rpc('social_inbox', {
    expected,
    conversation,
    older_than: older,
    through_id: through,
  }).setHeader('Authorization', 'Bearer ' + session.access_token);
  if (error || accountScope() !== expected || !Array.isArray(data?.messages) || !data.unread)
    throw Error('Não foi possível atualizar a conversa.');
  return data as { unread: Record<string, number>; messages: PageMessage[]; chat?: ChatPreferences; replies?: Record<string, ReplyPreview>; fichas?: number[] };
}

export type ChatPreferences = {
  muted: boolean;
  shareReads: boolean;
  shareTyping: boolean;
  seen: number | null;
  typingMs: number;
};
export type ReplyPreview = { id: number; mine: boolean; body: string };
async function chatRpc(owner: string, rpc: 'direct_chat' | 'shared_ficha', action: string, payload: Record<string, unknown>) {
  if (!owner || accountScope() !== owner) throw Error('Entre novamente.');
  const { remote } = await import('../data/remote');
  const client = remote();
  const session = (await client.auth.getSession()).data.session;
  if (!session?.access_token || session.user.id !== owner || accountScope() !== owner) throw Error('Entre novamente.');
  const { data, error } = await client.rpc(rpc, { action, payload })
    .setHeader('Authorization', 'Bearer ' + session.access_token);
  if (error || !data || accountScope() !== owner) throw Error('Não foi possível confirmar a conversa.');
  return data;
}

export const directChat = (owner: string, action: 'reply' | 'typing' | 'reads' | 'indicate' | 'mute', payload: Record<string, unknown>) =>
  chatRpc(owner, 'direct_chat', action, payload);
export const sharedFicha = (owner: string, action: 'send' | 'read', payload: Record<string, unknown>) =>
  chatRpc(owner, 'shared_ficha', action, payload);
