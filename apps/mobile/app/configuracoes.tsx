import { useEffect, useState } from 'react';
import { Linking, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { Body, Button, Card, Field, Screen, Title } from '../src/ui/kit';
import { configured } from '../src/data/remote';
import { useSession } from '../src/features/session';
import { build, diagnostic, release, supportAddress, supportApi, supportMail } from '../src/features/support';

type Status = { enabled: boolean; admin: boolean };
type Queue = { enabled: boolean; openReports: number; reports: { id: string; source: string; reason: string; stage: string }[] };

export default function Settings() {
  const router = useRouter();
  const { account, online } = useSession();
  const owner = account?.id;
  const available = !!owner && owner !== 'demo-local' && configured && online;
  const [status, setStatus] = useState<Status>();
  const [queue, setQueue] = useState<Queue>();
  const [message, setMessage] = useState('');
  const [kind, setKind] = useState<'feedback' | 'bug'>('feedback');
  const [include, setInclude] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const details = diagnostic(Platform.OS);
  useEffect(() => {
    let active = true;
    if (available && owner) {
      supportApi<Status>(owner, 'status').then(s => { if (active) { setStatus(s); setQueue(undefined); } })
        .catch(() => { if (active) { setStatus(undefined); setQueue(undefined); } });
    }
    return () => { active = false; };
  }, [available, owner]);
  async function admin(toggle?: boolean) {
    if (!available || !owner || !status?.admin || busy) return;
    setBusy(true);
    setError('');
    try {
      if (toggle !== undefined) await supportApi(owner, 'flag', { enabled: toggle });
      const data = await supportApi<Queue>(owner, 'queue');
      setQueue(data);
      setStatus({ enabled: data.enabled, admin: true });
    } catch {
      setQueue(undefined);
      setError('Não foi possível consultar a administração. Confira sua conexão e autorização.');
    } finally { setBusy(false); }
  }
  async function contact(type = kind, draft = message) {
    setError('');
    try {
      await Linking.openURL(supportMail(type, draft, include && status?.enabled ? details : undefined));
    } catch {
      setError('Não foi possível abrir o e-mail. Escreva para ' + supportAddress + '.');
    }
  }
  return <Screen>
    <Button quiet label="‹ Voltar" onPress={() => router.canGoBack() ? router.back() : router.replace('/perfil')}/>
    <Title>Configurações</Title>
    <Card>
      <Body strong>Conta, privacidade e dados</Body>
      <Button quiet label="Conta, sincronização e backup" onPress={() => router.push('/perfil')}/>
      <Button quiet label="Preferências da ofensiva e avisos" onPress={() => router.push('/ofensiva')}/>
      <Button quiet label="Notificações" onPress={() => router.push('/notificacoes')}/>
    </Card>
    <Card>
      <Body strong>Central de ajuda</Body>
      <Body>Sem internet? Seus registros locais continuam disponíveis. Para enviar dados a outros aparelhos, confira a sincronização privada no perfil.</Body>
      <Body>Antes de trocar de aparelho, guarde um backup privado. Nunca envie senhas, tokens, fotos pessoais ou backups ao suporte.</Body>
      <Body>Se precisar de ajuda, escreva para {supportAddress}.</Body>
      <Button quiet label="Enviar feedback por e-mail" onPress={() => void contact('feedback', '')}/>
      <Button quiet label="Relatar bug por e-mail" onPress={() => void contact('bug', '')}/>
      {available && status?.enabled && <>
        <Button quiet label={kind === 'feedback' ? 'Tipo: feedback' : 'Tipo: relatório de bug'} onPress={() => setKind(kind === 'feedback' ? 'bug' : 'feedback')}/>
        <Field label="Descrição (opcional)" value={message} onChangeText={setMessage} maxLength={1000} multiline/>
        {!!details && <Button quiet label={include ? 'Remover diagnóstico' : 'Incluir versão e plataforma'} onPress={() => setInclude(!include)}/>}
        <Body strong>Prévia do e-mail</Body>
        <Body>{message.trim() || 'Sem descrição'}</Body>
        {include && <Body>{details}</Body>}
        <Button label="Revisar e-mail antes de enviar" onPress={() => void contact()}/>
      </>}
    </Card>
    <Card>
      <Body strong>Versão e novidades</Body>
      <Body>KYNEX {release} · {build}</Body>
      <Body>Foundation Lock · 0.6A em validação: conta, configurações, privacidade, suporte e melhorias funcionais. Interface atual preservada.</Body>
    </Card>
    {available && status?.admin && <Card>
      <Body strong>Administração</Body>
      <Body>Fila de denúncias sem conteúdo privado. A análise detalhada segue o procedimento interno de moderação.</Body>
      <Button quiet disabled={busy} label="Consultar fila" onPress={() => void admin()}/>
      <Button quiet disabled={busy} label={status.enabled ? 'Desativar formulário de suporte' : 'Ativar formulário de suporte'} onPress={() => void admin(!status.enabled)}/>
      {queue && <>
        <Body>{queue.openReports} denúncias abertas</Body>
        {queue.reports.map(report => <Body key={report.id}>{report.id.slice(0,8)} · {report.source} · {report.reason} · {report.stage}</Body>)}
      </>}
    </Card>}
    {!!error && <Body>{error}</Body>}
  </Screen>;
}
