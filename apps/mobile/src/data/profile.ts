import type { SupabaseClient } from '@supabase/supabase-js';
import type { Profile } from './local';

// A resposta do primeiro envio pode se perder. Repetir a operação preserva o perfil aceito.
export async function syncProfile(client: SupabaseClient, id: string, pending: Profile | null) {
  if (pending) {
    if (pending.id !== id) throw new Error('Proprietário inválido');
    const write = await client.from('profiles').upsert(pending, {
      onConflict: 'id',
      ignoreDuplicates: true,
    });
    if (write.error) throw write.error;
  }
  const result = await client
    .from('profiles')
    .select('id,display_name,timezone')
    .eq('id', id)
    .maybeSingle<Profile>();
  if (result.error) throw result.error;
  if ((pending || result.data) && result.data?.id !== id) {
    throw new Error('Perfil não confirmado');
  }
  return result.data;
}
