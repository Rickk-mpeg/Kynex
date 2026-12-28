import { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Avatar, SendImage } from '../social/Community.web';
import { Connect } from '../social/Connect.web';
import { accountScope } from '../social/identity';
import { request, type Action } from '../social/client.web';
import { canOfferPhoto } from '../data/account';
import { cacheIdentity, readIdentity, useSession } from './session';
import { Body, Button } from '../ui/kit';

export function GooglePhotoOffer({ owner }: { owner: string }) {
  const { methods, identity, busy, online } = useSession();
  const router = useRouter();
  const offered = useRef(false);
  useEffect(() => {
    if (busy || !online || !methods?.photo || !identity?.handle || offered.current) return;
    const key = 'kynex.photoChoice.' + owner;
    try {
      if (!canOfferPhoto(methods.photo, identity.portrait, localStorage.getItem(key))) return;
      localStorage.setItem(key, 'offered');
    } catch { return; }
    offered.current = true;
    Alert.alert('Usar sua foto do Google?', 'É opcional. Confira seu perfil e confirme antes de compartilhar a foto com seus amigos.', [
      { text: 'Agora não', style: 'cancel' },
      { text: 'Abrir meu perfil', onPress: () => { if (owner === accountScope()) router.push('/perfil'); } }
    ]);
  }, [busy, online, methods, identity, owner, router]);
  return null;
}

export function AccountAvatar({owner}: {owner:string}) {
  const { methods, identity, online, busy } = useSession();
  const [sending, wait] = useState(false);
  const disabled = !online || busy || sending;
  const pending = useRef(false);
  async function save(action: Action, peer?: string, value?: string) {
    if (pending.current || owner !== accountScope() || action !== 'avatar' || disabled) return;
    pending.current = true;
    wait(true);
    try {
      const result = await request('avatar', undefined, value);
      if (owner !== accountScope()) return;
      if (!result?.me) throw Error();
      cacheIdentity(owner, result.me.name, true, result.portrait);
    } catch { Alert.alert('Não foi possível salvar a foto. Confira a conexão e tente novamente.'); }
    finally { wait(false); pending.current = false; }
  }
  return <>
    <Avatar data={identity?.portrait} />
    {!!identity?.handle && <Body strong>@{identity.handle}</Body>}
    {identity?.connected ? <>
      <SendImage run={save} busy={disabled} />
      {typeof navigator.mediaDevices?.getUserMedia === 'function' && <SendImage run={save} busy={disabled} capture />}
      {!!methods?.photo && <SendImage run={save} busy={disabled} google={methods.photo} />}
      {!!identity.portrait && <Button quiet label="Remover foto da conta" disabled={disabled}
        onPress={() => Alert.alert('Remover foto da conta?', 'A alteração também vale para o Social.', [
          {text:'Cancelar'}, {text:'Remover',style:'destructive',onPress:()=>void save('avatar', undefined, '')}
        ])} />}
    </> : online && !busy && <>
      <Body>A foto também aparece no Social. Confirme seu usuário e, se tiver uma chave antiga, vincule-a primeiro.</Body>
      <Connect refresh={() => void readIdentity(owner)} />
    </>}
  </>;
}
