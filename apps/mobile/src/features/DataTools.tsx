import { Alert, Platform } from 'react-native';
import { useEffect, useRef, useState } from 'react';
import { Body, Button, Card } from '../ui/kit';
import { backup, linkLocal, previewBackup, restoreBackup, status, type Source } from '../data/cloud';
import { changed } from '../data/trainingChanges';
import { remote } from '../data/remote';
import { trainingDatabase, deleteAccount, refreshLocal } from './session';
import { setCloud, syncNow, useCloud } from './cloudSession';

function confirm(title: string, note: string, job: () => void) {
  Alert.alert(title, note, [{ text: 'Cancelar' }, { text: 'Confirmar', onPress: job }]);
}
export function DataTools({ owner, online }: { owner: string; online: boolean }) {
  const db = trainingDatabase(),
    local = owner === 'demo-local';
  const [saving, wait] = useState(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const s = useCloud(owner);
  const active = () => mounted.current && !status(db, owner).enabled;
  const busy = s.running || saving;
  const canLink =
    !local &&
    Platform.OS === 'web' &&
    !!db.getFirstSync(
      "SELECT 1 FROM profile_cache WHERE id='demo-local' AND NOT EXISTS(SELECT 1 FROM cloud_import WHERE source='demo-local')",
    );
  async function download(full: boolean) {
    wait(true);
    try {
      const file = backup(db, owner);
      let account;
      if (full) {
        const api = remote();
        const { data, error } = await api.rpc('account_data', {
          operation: 'export',
          expected: owner,
        });
        if (error || !data) throw Error();
        account = data;
      }
      if (!mounted.current) return false;
      const url = URL.createObjectURL(
        new Blob([JSON.stringify({ ...file, account })], { type: 'application/json' }),
      );
      const a = document.createElement('a');
      a.href = url;
      a.download = 'kynex-' + new Date().toISOString().slice(0, 10) + '.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      return true;
    } catch {
      if (mounted.current) Alert.alert('Não foi possível exportar todos os dados.');
      return false;
    } finally {
      wait(false);
    }
  }
  const failed = () => {
    if (mounted.current) Alert.alert(
      'Importação interrompida',
      'Confira a conta, o formato kynex-7 e a conexão se o arquivo for remoto. Uma sessão aberta, foto incompatível ou registros divergentes também podem impedir a cópia. Guarde o original.',
    );
  };
  const review = (summary: string, commit: () => Promise<number>) => {
    if (!active()) return;
    confirm('Prévia da recuperação', summary +
      ' A conta mantém os dados atuais. Fotos e rotas importadas ficam neste aparelho até você autorizar a sincronização. Confirme que os dados são seus para baixar um backup privado do destino.',
      async () => {
        if (!active() || !(await download(false)) || !active()) return;
        confirm('Importar agora?', 'Confira se o backup do destino foi salvo em local seguro. Guarde o original. A sincronização continuará pausada.', async () => {
          if (!active()) return;
          wait(true);
          try {
            const added = await commit();
            if (mounted.current) {
              refreshLocal(owner);
              changed(owner);
              Alert.alert('Recuperação concluída', added + ' registros adicionados. Confira o histórico antes de reativar a sincronização.');
            }
          } catch { failed(); }
          finally { wait(false); }
        });
      });
  };
  function inspect(input: ReturnType<typeof backup>, source: Source) {
    if (!active()) return;
    const counts = previewBackup(db, owner, input, source);
    const { workouts, templates, cardio, photos, routes, events, added, kept, repeated, conflicts, archived } = counts;
    if (conflicts) {
      Alert.alert('Conflito de versões', conflicts + ' registros têm o mesmo identificador e conteúdos diferentes. Nada foi importado. Guarde as duas cópias.');
      return;
    }
    if (!added) {
      Alert.alert('Não há dados novos', repeated + ' registros já existentes e ' + kept + ' versões atuais preservadas.');
      return;
    }
    review(
      added + ' novos registros, incluindo ' + workouts + ' treinos, ' + templates +
      ' versões de fichas, ' + cardio + ' atividades de cardio, ' + events + ' eventos, ' +
      photos + ' fotos e ' + routes + ' rotas. ' + repeated + ' repetidos. ' + kept +
      ' preferências ou registros diários divergentes serão mantidos como estão.' +
      (archived ? ' As ' + archived + ' divergências arquivadas permanecem apenas no arquivo.' : '') +
      (source === 'local' ? ' O perfil antigo será vinculado a esta conta uma única vez e preservado no aparelho.' : '') +
      ' A identidade e o Social não são substituídos pelo backup.',
      async () => (source === 'local' ? linkLocal(db, owner) :
        restoreBackup(db, owner, input, source === 'legacy-file')).added,
    );
  }
  function pickBackup() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file || !active()) return;
      if (file.size > 64000000) return Alert.alert('Arquivo maior que o limite de 64 MB.');
      wait(true);
      try {
        const data = JSON.parse(await file.text());
        if (active()) inspect(data, !local && data?.owner === 'demo-local' ? 'legacy-file' : 'file');
      } catch { failed(); }
      finally { wait(false); }
    };
    input.click();
  }
  async function archive() {
    wait(true);
    try {
      const { previewArchive } = await import('../activity/archive');
      if (!active()) return;
      const result = await previewArchive(db, owner, remote());
      if (!active()) return;
      if (!result.workouts && !result.cardio) {
        Alert.alert('Nenhum registro novo no arquivo antigo desta conta.');
        return;
      }
      review('Arquivo antigo da conta com ' + result.workouts + ' treinos e ' + result.cardio +
        ' atividades de cardio. Só serão recuperados os resumos disponíveis. Nenhum dado será enviado.',
        () => result.restore(active));
    } catch { failed(); }
    finally { wait(false); }
  }
  const configure = (key: 'enabled' | 'photos' | 'routes') =>
    confirm(
      s[key] ? 'Pausar envio e recebimento?' : 'Ativar sincronização privada?',
      s[key]
        ? 'As cópias existentes ficam preservadas.'
        : key === 'enabled'
          ? 'Envia fichas, preferências, notas, agenda, registros, recompensas e resumos à sua conta. Atividades válidas contam nas duplas aceitas. Fotos e rotas precisam de autorização separada ao ativar.'
          : 'Esta opção inclui dados sensíveis na sua conta. Use um dispositivo privado.',
      () => setCloud(owner, key === 'enabled' && !s.enabled
        ? { enabled: true, photos: false, routes: false }
        : { ...s, [key]: !s[key] }),
    );
  return (
    <>
      {!local && (
        <Card>
          <Body strong>Sincronização privada</Body>
          <Body>
            {!s.enabled
              ? 'Pausada'
              : s.running
                ? 'Sincronizando…'
                : s.paused
                  ? 'Envio pausado após seis falhas. Confira a conexão e toque em Sincronizar agora.'
                  : s.failures
                    ? 'Envio pendente. Tentaremos novamente.'
                    : s.pending + ' alterações pendentes'}{' '}
            ·{' '}
            {s.last
              ? 'Última conclusão em ' + new Date(s.last).toLocaleString('pt-BR')
              : 'Sem sincronização concluída'}
          </Body>
          {!!s.conflicts && (
            <Body>
              {s.conflicts} versões locais divergentes preservadas na exportação. A revisão da nuvem
              foi mantida.
            </Body>
          )}
          <Button
            disabled={busy}
            label={s.enabled ? 'Pausar sincronização' : 'Ativar sincronização'}
            onPress={() => configure('enabled')}
          />
          {s.enabled && (
            <>
              <Button
                disabled={!online || busy}
                label="Sincronizar agora"
                onPress={() => void syncNow(owner)}
              />
              <Button
                quiet
                disabled={busy}
                label={s.routes ? 'Pausar cópia de rotas' : 'Incluir rotas GPS privadas'}
                onPress={() => configure('routes')}
              />
              {Platform.OS === 'web' && (
                <Button
                  quiet
                  disabled={busy}
                  label={s.photos ? 'Pausar cópia de fotos' : 'Incluir fotos privadas'}
                  onPress={() => configure('photos')}
                />
              )}
            </>
          )}
        </Card>
      )}
      {Platform.OS === 'web' && (
        <Card>
          <Body strong>Backup e recuperação</Body>
          <Body>
            O arquivo inclui seus dados privados, fotos e rotas sem criptografia. Guarde-o em local
            protegido.
          </Body>
          <Button disabled={busy} label="Baixar cópia local" onPress={() => void download(false)} />
          {!local && (
            <>
              <Button
                quiet
                disabled={busy || !online}
                label="Exportar conta e dados locais"
                onPress={() => void download(true)}
              />
              <Body>Inclui os dados disponíveis do titular, sem conteúdo privado de outras pessoas. Algumas categorias podem exigir solicitação pelo suporte.</Body>
            </>
          )}
          <Body>
            Para recuperar dados, pause a sincronização. Use um arquivo KYNEX deste perfil ou
            de um perfil local seu. Dados de outro site ou do Expo Go só podem ser lidos na
            instalação original. Se houver opção de exportar, use-a lá e guarde a cópia.
          </Body>
          {canLink && (
            <Button
              quiet
              disabled={busy || s.enabled}
              label="Revisar perfil local detectado"
              onPress={() => confirm('Este perfil local é seu?',
                'Só prossiga se você criou o perfil neste navegador e tem autorização para acessar os dados. A prévia não altera a conta.',
                () => {
                  if (!active()) return;
                  if (localStorage.getItem('kynex.social.session.v1')) {
                    Alert.alert('Preserve o Social antigo', 'Antes de importar, vincule a chave antiga à conta correta. Para copiá-la, saia da conta, abra o perfil local e acesse Social → Meu perfil. Guarde a chave e saia do Social antigo se não quiser vinculá-lo.');
                    return;
                  }
                  try { inspect(backup(db, 'demo-local'), 'local'); }
                  catch { failed(); }
                })}
            />
          )}
          <Button
            quiet
            disabled={busy || s.enabled}
            label="Revisar backup JSON"
            onPress={pickBackup}
          />
          {!local && (
            <Button
              quiet
              disabled={busy || s.enabled || !online}
              label="Consultar histórico antigo da conta"
              onPress={() => void archive()}
            />
          )}
        </Card>
      )}
      {!local && (
        <Card>
          <Body strong>Segurança da conta</Body>
          <Button
            quiet
            disabled={!online || busy}
            label="Excluir minha conta"
            onPress={() =>
              confirm(
                'Excluir conta e dados vinculados?',
                'Entre com senha e confirme em até cinco minutos. A exclusão apaga sua conta, os dados sincronizados, a cópia local, as conversas diretas para ambos e as respostas às suas publicações. Grupos podem passar a outro responsável. Denúncias, evidências de moderação e cópias offline em outros aparelhos podem permanecer. Exporte seus dados antes de continuar.',
                () => void deleteAccount(owner),
              )
            }
          />
        </Card>
      )}
    </>
  );
}
