import { Alert, Platform } from 'react-native';
import { useState } from 'react';
import { Body, Button, Card } from '../ui/kit';
import { backup, linkLocal, restoreBackup } from '../data/cloud';
import { changed } from '../data/trainingChanges';
import { remote } from '../data/remote';
import { trainingDatabase, deleteAccount } from './session';
import { setCloud, syncNow, useCloud } from './cloudSession';

function confirm(title: string, note: string, job: () => void) {
  Alert.alert(title, note, [{ text: 'Cancelar' }, { text: 'Confirmar', onPress: job }]);
}
export function DataTools({ owner, online }: { owner: string; online: boolean }) {
  const db = trainingDatabase(),
    local = owner === 'demo-local';
  const [saving, wait] = useState(false);
  const s = useCloud(owner);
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
      const url = URL.createObjectURL(
        new Blob([JSON.stringify({ ...file, account })], { type: 'application/json' }),
      );
      const a = document.createElement('a');
      a.href = url;
      a.download = 'kynex-' + new Date().toISOString().slice(0, 10) + '.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch {
      Alert.alert('Não foi possível exportar todos os dados.');
    } finally {
      wait(false);
    }
  }
  const configure = (key: 'enabled' | 'photos' | 'routes') =>
    confirm(
      s[key] ? 'Pausar envio e recebimento?' : 'Ativar sincronização privada?',
      s[key]
        ? 'As cópias existentes ficam preservadas.'
        : key === 'enabled'
          ? 'Envia fichas, preferências, notas, agenda, registros, recompensas e resumos à sua conta. Atividades válidas contam nas duplas aceitas. Fotos e rotas dependem das suas opções separadas.'
          : 'Esta opção inclui dados sensíveis na sua conta. Use um dispositivo privado.',
      () => setCloud(owner, { ...s, [key]: !s[key] }),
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
          {canLink && (
            <Button
              quiet
              disabled={busy || s.enabled}
              label="Importar perfil local com sincronização pausada"
              onPress={() =>
                confirm(
                  'Estes dados locais são seus?',
                  'Confirme apenas no seu próprio aparelho. Copia treinos, agenda, preferências, fotos e rotas para esta conta. A cópia local original permanece separada. Este vínculo só pode ser feito uma vez.',
                  () => {
                    try {
                      linkLocal(db, owner);
                      changed(owner);
                      Alert.alert('Cópia concluída. Reabra o app para atualizar as preferências.');
                    } catch {
                      Alert.alert(
                        'Não foi possível copiar. Confira se existem registros divergentes.',
                      );
                    }
                  },
                )
              }
            />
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
            <Button
              quiet
              disabled={busy || !online}
              label="Exportar conta e dados locais"
              onPress={() => void download(true)}
            />
          )}
          <Button
            quiet
            disabled={busy || s.enabled}
            label="Restaurar cópia local com sincronização pausada"
            onPress={() => {
              const input = document.createElement('input');
              input.type = 'file';
              input.accept = '.json';
              input.onchange = async () => {
                const file = input.files?.[0];
                if (!file) return;
                confirm(
                  'Restaurar dados neste perfil?',
                  'Use somente um arquivo seu. A restauração adiciona dados locais ausentes e para se houver divergência.',
                  async () => {
                    try {
                      if (file.size > 64000000) throw Error();
                      restoreBackup(db, owner, JSON.parse(await file.text()));
                      changed(owner);
                      Alert.alert('Cópia restaurada.');
                    } catch {
                      Alert.alert(
                        'Arquivo incompatível ou conflito. Seus dados foram preservados.',
                      );
                    }
                  },
                );
              };
              input.click();
            }}
          />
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
                'Entre novamente há menos de cinco minutos. Esta ação apaga a conta, Social, dados sincronizados e a cópia desta conta neste aparelho. Outros aparelhos podem manter cópias offline. Exporte antes de continuar.',
                () => void deleteAccount(owner),
              )
            }
          />
        </Card>
      )}
    </>
  );
}
