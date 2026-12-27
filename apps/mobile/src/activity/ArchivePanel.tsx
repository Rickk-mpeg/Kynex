import { useEffect, useState } from 'react';
import { Alert, Platform } from 'react-native';
import { remote } from '../data/remote';
import { trainingDatabase, logout, refreshLocal } from '../features/session';
import { changed } from '../data/trainingChanges';
import { Card, Body, Button } from '../ui/kit';
import { backup, configure, restore, status, synchronize, resolveNext } from '../data/cloud';

function ask(title: string, body: string, action: () => void) {
  Alert.alert(title, body, [{ text: 'Cancelar' }, { text: 'Confirmar', onPress: action }]);
}
export function Portable({ owner }: { owner: string }) {
  if (Platform.OS !== 'web') return null;
  const db = trainingDatabase();
  async function download(includeRemote: boolean) {
    try {
      const result = includeRemote
        ? await remote().rpc('account_data', { expected: owner, operation: 'export' })
        : null;
      if (result?.error) throw Error();
      const data = {
        format: 'kynex-7',
        owner,
        profile: db.getFirstSync('select * from profile_cache where id=?', owner),
        items: backup(db, owner),
        cloud: result?.data,
      };
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data)], { type: 'application/json' }),
      );
      const link = document.createElement('a');
      link.href = url;
      link.download = 'kynex-' + Date.now() + '.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      Alert.alert('Exportação incompleta. Confira a conexão e o espaço disponível.');
    }
  }
  function upload() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async () => {
      try {
        const file = input.files?.[0];
        if (!file || file.size > 50 * 1024 * 1024) throw Error();
        const data = JSON.parse(await file.text());
        if (
          data.format !== 'kynex-7' ||
          !Array.isArray(data.items) ||
          ![owner, 'demo-local'].includes(data.owner)
        )
          throw Error();
        ask(
          data.owner === owner
            ? 'Restaurar nesta conta?'
            : 'Vincular meus dados locais à conta atual?',
          'Confirme que o arquivo é seu. Inclui preferências, atividades, fotos e rotas. Somente registros ausentes serão copiados. A sincronização, se ativa, poderá enviá-los à sua conta.',
          () => {
            try {
              const r = restore(db, owner, data.items);
              refreshLocal(owner);
              changed(owner);
              Alert.alert(
                'Restauração concluída',
                r.inserted +
                  ' registros adicionados. ' +
                  r.skipped +
                  ' já existentes ou ignorados.',
              );
            } catch {
              Alert.alert('Arquivo incompatível. A importação foi desfeita.');
            }
          },
        );
      } catch {
        Alert.alert('Escolha um backup KYNEX desta conta ou do perfil local de até 50 MB.');
      }
    };
    input.click();
  }
  return (
    <Card>
      <Body strong>Backup e portabilidade</Body>
      <Body>
        O arquivo contém dados privados sem senha, inclusive fotos e GPS. Guarde em local seguro.
        Conclua gravações antes de exportar. A restauração usa os registros locais, sem substituir
        os existentes.
      </Body>
      <Button quiet label="Exportar backup local" onPress={() => void download(false)} />
      {owner !== 'demo-local' && (
        <Button
          quiet
          label="Exportar dados da conta e deste aparelho"
          onPress={() => void download(true)}
        />
      )}
      <Button quiet label="Importar backup ou vincular perfil local" onPress={upload} />
    </Card>
  );
}
export function Archive({ owner, disabled }: { owner: string; disabled: boolean }) {
  const db = trainingDatabase();
  const [s, show] = useState(() => status(db, owner)),
    [busy, wait] = useState(false);
  useEffect(() => {
    const t = setInterval(() => show(status(db, owner)), 5000);
    return () => clearInterval(t);
  }, [db, owner]);
  const conflict = s.conflicts
    ? db.getFirstSync<{ kind: string }>(
        'select kind from cloud_queue where owner=? and conflict=1 order by rev limit 1',
        owner,
      )
    : null;
  function resolve(cloud: boolean) {
    try {
      resolveNext(db, owner, cloud);
      show(status(db, owner));
      refreshLocal(owner);
      changed(owner);
    } catch {
      Alert.alert('Histórico preservado. Exporte as cópias para revisão.');
    }
  }
  async function sync() {
    wait(true);
    try {
      const n = await synchronize(db, owner, remote(), true);
      if (n) {
        refreshLocal(owner);
        changed(owner);
      }
    } catch {
      Alert.alert(
        'Sincronização pendente',
        'Seus dados locais foram mantidos. Verifique a conexão e tente novamente.',
      );
    } finally {
      show(status(db, owner));
      wait(false);
    }
  }
  function toggle(enabled: boolean, media: boolean) {
    configure(db, owner, enabled, media);
    show(status(db, owner));
    if (enabled && !disabled) void sync();
  }
  async function remove() {
    wait(true);
    try {
      const result = await remote().rpc('account_data', { expected: owner, operation: 'delete' });
      if (result.error || !result.data?.removed) throw Error();
      configure(db, owner, false, false);
      await logout();
    } catch {
      Alert.alert(
        'Exclusão não confirmada',
        'Entre com senha há menos de cinco minutos e tente novamente.',
      );
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <Card>
        <Body strong>Nuvem privada</Body>
        <Body>
          {s.enabled ? 'Ativa' : 'Pausada'} · {s.pending} pendências · {s.conflicts} conflitos
        </Body>
        <Body>
          {s.last
            ? 'Última sincronização em ' + new Date(s.last).toLocaleString('pt-BR')
            : 'Ainda sem sincronização concluída.'}
        </Body>
        {!!s.retry && <Body>Houve uma falha. Nova tentativa automática ao reconectar.</Body>}
        {s.enabled ? (
          <>
            <Button
              label={busy ? 'Sincronizando…' : 'Sincronizar agora'}
              disabled={busy || disabled}
              onPress={() => void sync()}
            />
            <Button
              quiet
              label="Pausar sincronização"
              disabled={busy}
              onPress={() => toggle(false, !!s.media)}
            />
            {Platform.OS === 'web' && (
              <Button
                quiet
                disabled={busy}
                label={s.media ? 'Pausar backup de fotos e rotas' : 'Incluir fotos e rotas GPS'}
                onPress={() =>
                  s.media
                    ? toggle(true, false)
                    : ask(
                        'Incluir fotos e rotas GPS?',
                        'Estes dados privados ficarão disponíveis nos aparelhos em que você ativar esta opção.',
                        () => toggle(true, true),
                      )
                }
              />
            )}
          </>
        ) : (
          <Button
            disabled={busy}
            label="Ativar sincronização"
            onPress={() =>
              ask(
                'Ativar nesta conta?',
                'Compartilha com seus aparelhos as fichas, datas, cargas, histórico, resumos de GPS, notas, preferências e recompensas. A dupla recebe apenas a participação diária. Fotos e rotas exigem autorização separada.',
                () => toggle(true, false),
              )
            }
          />
        )}
        <Body>Pausar mantém as cópias existentes. Treinos em andamento ficam neste aparelho.</Body>
        {conflict && (
          <>
            <Body>
              Alterações simultâneas em {conflict.kind}. Exporte a conta antes de resolver.
            </Body>
            <Button
              quiet
              label="Preferir este aparelho"
              onPress={() =>
                ask('Enviar a versão local?', 'Históricos concluídos são imutáveis.', () =>
                  resolve(false),
                )
              }
            />
            <Button
              quiet
              label="Usar a versão da nuvem"
              onPress={() =>
                ask('Usar a cópia remota?', 'Substitui apenas o registro em conflito.', () =>
                  resolve(true),
                )
              }
            />
          </>
        )}
      </Card>
      <Card>
        <Button
          quiet
          disabled={busy || disabled}
          label="Excluir minha conta"
          onPress={() =>
            ask(
              'Excluir conta definitivamente?',
              'Apaga a conta, os dados na nuvem, as amizades e as conversas. O perfil local independente permanece. Exporte antes. Requer entrada recente por senha.',
              () => void remove(),
            )
          }
        />
      </Card>
    </>
  );
}
