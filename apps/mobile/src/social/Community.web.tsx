import { useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
import { Body, Button, Card, Field } from '../ui/kit';
import { request, type Action, type SocialState } from './client.web';
import { Expand } from '../strength/parts';
import { trainingDatabase, useSession } from '../features/session';
import { tracks, timeline } from '../activity/repository';
import { repository } from '../strength/model';

type Run = (action: Action, peer?: string, value?: string, nonce?: string) => Promise<void>;
export function Pixels({ data, size }: { data: string; size: number }) {
  const src = useMemo(() => {
    const raw = atob(data);
    if (raw.length !== size * size * 3) return;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d')!,
      img = ctx.createImageData(size, size);
    for (let i = 0, j = 0; i < raw.length; i += 3, j += 4) {
      img.data[j] = raw.charCodeAt(i);
      img.data[j + 1] = raw.charCodeAt(i + 1);
      img.data[j + 2] = raw.charCodeAt(i + 2);
      img.data[j + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL();
  }, [data, size]);
  return src ? (
    <img
      alt={size === 48 ? 'Foto do perfil' : 'Foto da conversa'}
      src={src}
      width={size}
      style={{ maxWidth: '100%', borderRadius: size === 48 ? '50%' : 12 }}
    />
  ) : (
    <Body>Carregando foto…</Body>
  );
}
export function SendImage({ peer, run, busy }: { peer?: string; run: Run; busy: boolean }) {
  const [loading, wait] = useState(false);
  async function choose(file: File) {
    wait(true);
    const url = URL.createObjectURL(file);
    try {
      if (
        !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
        file.size > 8 * 1024 * 1024
      )
        throw Error();
      const img = new Image();
      img.src = url;
      await img.decode();
      if (img.naturalHeight * img.naturalWidth > 25000000) throw Error();
      const size = peer ? 240 : 48;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext('2d')!;
      const scale = peer
        ? Math.min(size / img.width, size / img.height)
        : Math.max(size / img.width, size / img.height);
      ctx.drawImage(
        img,
        (size - img.width * scale) / 2,
        (size - img.height * scale) / 2,
        img.width * scale,
        img.height * scale,
      );
      const pixels = ctx.getImageData(0, 0, size, size).data;
      let rgb = '';
      for (let i = 0; i < pixels.length; i += 4)
        rgb += String.fromCharCode(pixels[i]!, pixels[i + 1]!, pixels[i + 2]!);
      const value = btoa(rgb),
        nonce = crypto.randomUUID();
      Alert.alert(
        peer ? 'Enviar foto nesta conversa?' : 'Atualizar foto do perfil?',
        peer ? 'A pessoa poderá guardar uma cópia.' : 'A imagem ficará visível para seus amigos.',
        [
          { text: 'Cancelar' },
          {
            text: 'Confirmar',
            onPress: () => void run(peer ? 'photo' : 'avatar', peer, value, nonce),
          },
        ],
      );
    } catch {
      Alert.alert('Escolha uma foto JPEG, PNG ou WebP de até 8 MB e 25 megapixels.');
    } finally {
      URL.revokeObjectURL(url);
      wait(false);
    }
  }
  return (
    <Button
      quiet
      disabled={loading || busy}
      label={loading ? 'Preparando…' : peer ? 'Enviar foto' : 'Escolher foto de perfil'}
      onPress={() => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/png,image/jpeg,image/webp';
        input.onchange = () => {
          const file = input.files?.[0];
          if (file) void choose(file);
        };
        input.click();
      }}
    />
  );
}
export function Photo({ peer, id }: { peer: string; id: number }) {
  const [rgb, set] = useState(''),
    [loading, wait] = useState(false);
  return rgb ? (
    <Pixels size={240} data={rgb} />
  ) : (
    <Button
      quiet
      disabled={loading}
      label={loading ? 'Carregando…' : 'Ver foto'}
      onPress={async () => {
        wait(true);
        try {
          const r = await request('read_photo', peer, String(id));
          if (!r) throw Error();
          set(r.rgb);
        } catch {
          Alert.alert('Foto indisponível.');
        } finally {
          wait(false);
        }
      }}
    />
  );
}
export function Search({ run, busy }: { run: Run; busy: boolean }) {
  const [q, write] = useState(''),
    [matches, set] = useState<SocialState['me'][]>(),
    [loading, wait] = useState(false);
  return (
    <Card>
      <Field
        label="Usuário exato"
        value={q}
        maxLength={24}
        editable={!loading}
        onChangeText={(v) => {
          write(v);
          set(undefined);
        }}
      />
      <Button
        disabled={loading || q.trim().length < 3}
        label={loading ? 'Buscando…' : 'Buscar pessoas'}
        onPress={async () => {
          wait(true);
          try {
            set((await request('search', undefined, q.trim()))?.matches);
          } catch {
            Alert.alert('Não foi possível buscar.');
          } finally {
            wait(false);
          }
        }}
      />
      {matches?.length === 0 && <Body>Nenhum perfil disponível. A busca é opcional.</Body>}
      {matches?.map((m) => (
        <Button
          quiet
          disabled={busy}
          key={m.code}
          label={'Convidar ' + m.name + ' · ' + m.code.slice(0, 6)}
          onPress={() => void run('request', m.code)}
        />
      ))}
    </Card>
  );
}
function Publish({ run, busy }: { run: Run; busy: boolean }) {
  const owner = useSession().account!.id,
    db = trainingDatabase();
  const items = timeline(
    owner,
    repository(db, owner).journeyData().history,
    tracks(db, owner).history(),
  ).filter((a) => a.valid);
  return (
    <>
      <Body>
        Amigos verão apenas a modalidade e o horário da publicação. Nenhuma rota, foto, carga ou
        nota será enviada.
      </Body>
      {!items.length && <Body>Conclua uma atividade válida para compartilhar.</Body>}
      {items.slice(0, 20).map((a) => (
        <Button
          key={a.id}
          quiet
          disabled={busy}
          label={a.type + ' · ' + new Date(a.ended).toLocaleString('pt-BR')}
          onPress={() =>
            Alert.alert('Publicar para amigos?', a.type, [
              { text: 'Cancelar' },
              { text: 'Publicar', onPress: () => void run('post', undefined, a.type, a.id) },
            ])
          }
        />
      ))}
    </>
  );
}
export function Feed({ data, run, busy }: { data: SocialState; run: Run; busy: boolean }) {
  const [comment, write] = useState({ id: '', text: '' });
  return (
    <>
      <Expand name="Compartilhar atividade" detail="Somente com amigos">
        <Publish run={run} busy={busy} />
      </Expand>
      {!data.feed?.length && (
        <Body>Quando você ou seus amigos publicarem, as atividades aparecerão aqui.</Body>
      )}
      {data.feed?.map((p) => (
        <Card key={p.id}>
          <Body strong>
            {p.name} · {p.sport}
          </Body>
          <Body>{new Date(p.at).toLocaleString('pt-BR')}</Body>
          {p.responses.map((r, i) => (
            <Body key={i}>
              {r.name} · {r.text ?? '👏'}
            </Body>
          ))}
          {p.mine ? (
            <Button
              quiet
              disabled={busy}
              label="Remover publicação"
              onPress={() =>
                Alert.alert(
                  'Retirar do feed?',
                  'Os comentários serão apagados. O treino permanece no histórico.',
                  [
                    { text: 'Cancelar' },
                    { text: 'Remover', onPress: () => void run('unpost', p.id) },
                  ],
                )
              }
            />
          ) : (
            <View>
              <Button
                quiet
                label="Aplaudir"
                disabled={busy}
                onPress={() => void run('like', p.id, '', crypto.randomUUID())}
              />
              <Field
                label="Comentário para o autor"
                value={comment.id === p.id ? comment.text : ''}
                maxLength={200}
                onChangeText={(text) => write({ id: p.id, text })}
              />
              <Button
                disabled={busy || comment.id !== p.id || !comment.text.trim()}
                label="Comentar"
                onPress={() => {
                  void run('comment', p.id, comment.text.trim(), crypto.randomUUID());
                  write({ id: '', text: '' });
                }}
              />
            </View>
          )}
        </Card>
      ))}
    </>
  );
}
