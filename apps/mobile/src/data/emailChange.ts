import type { SupabaseClient } from '@supabase/supabase-js';

type Auth = SupabaseClient['auth'];

export function validAddress(value: string) {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

// Do not replace the active session or its recovery/Google PKCE verifier.
// The server confirms the address via email links. The resulting codes must
// never be exchanged to sign the open app into a different account.
export async function requestEmailChange(
  active: Pick<Auth, 'getUser'>,
  isolated: () => Pick<Auth, 'signInWithPassword' | 'updateUser' | 'signOut' | 'dispose'>,
  owner: string,
  password: string,
  address: string,
  emailRedirectTo: string,
) {
  const email = address.trim().toLowerCase();
  if (!owner || !password || !validAddress(email)) throw Error('invalid_change');
  const { data: { user }, error } = await active.getUser();
  if (error || user?.id !== owner || !user.email_confirmed_at || !user.email ||
      user.email.toLowerCase() === email || !user.identities?.some(i => i.provider === 'email') ||
      user.factors?.some(f => f.status === 'verified')) throw Error('invalid_change');
  const auth = isolated();
  try {
    const check = await auth.signInWithPassword({ email: user.email, password });
    if (check.error || check.data.session?.user.id !== owner ||
        check.data.user?.id !== owner || check.data.user.factors?.some(f => f.status === 'verified'))
      throw Error('invalid_change');
    const current = await active.getUser();
    if (current.error || current.data.user?.id !== owner || current.data.user.email !== user.email)
      throw Error('invalid_change');
    const result = await auth.updateUser({ email }, { emailRedirectTo });
    if (result.error || result.data.user?.id !== owner ||
        result.data.user.new_email?.toLowerCase() !== email) throw Error('unconfirmed_change');
  } finally {
    try {
      const { error } = await auth.signOut({ scope: 'local' });
      if (error) throw Error('cleanup_failed');
    } finally {
      await auth.dispose();
    }
  }
}
