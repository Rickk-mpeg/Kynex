import { useRef, useState } from 'react';
import { trainingDatabase } from '../features/session';
import { repository, type Template } from '../strength/model';
import { exportSharedTemplate, importSharedTemplate } from '../strength/transfer';
import { Body, Button, Card } from '../ui/kit';
import { accountScope } from './identity';
import { sharedFicha } from './client.web';

function ownTemplates(owner: string) {
  try { return repository(trainingDatabase(), owner).read().templates.filter(t => !t.archived); }
  catch { return []; }
}

export function ShareFicha({ owner, pair, friend, busy, refresh }: {
  owner: string; pair: string; friend: string; busy: boolean; refresh: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [selection, setSelection] = useState<{ template: Template; doc: string; nonce: string }>();
  const [failure, setFailure] = useState('');
  const [waiting, setWaiting] = useState(false);
  const locked = useRef(false);
  function choose(t: Template) {
    setFailure('');
    try { setSelection({ template: t, doc: exportSharedTemplate(t), nonce: crypto.randomUUID() }); }
    catch { setSelection(undefined); setFailure('A ficha tem exercícios ou métodos incompatíveis com a cópia compartilhável.'); }
  }
  async function send() {
    if (!selection || busy || locked.current || accountScope() !== owner) return;
    locked.current = true;
    setWaiting(true);
    setFailure('');
    try {
      await sharedFicha(owner, 'send', { pair, nonce: selection.nonce, ficha: JSON.parse(selection.doc) });
      setSelection(undefined); setOpen(false); refresh();
    } catch { setFailure('Não foi possível confirmar o envio. Tente novamente.'); }
    finally { locked.current = false; setWaiting(false); }
  }
  if (!open) return <Button quiet label="Compartilhar ficha" disabled={busy} onPress={() => setOpen(true)} />;
  const templates = ownTemplates(owner);
  return <Card>
    <Body strong>Cópia de ficha para {friend}</Body>
    <Body>Envia somente nome, exercícios do catálogo e valores do plano que você registrou. Não inclui notas, instruções privadas, histórico nem cargas registradas. O amigo poderá guardar uma cópia independente.</Body>
    {!selection && templates.map(t => <Button key={t.id} quiet label={t.name} disabled={busy || waiting} onPress={() => choose(t)} />)}
    {!selection && !templates.length && <Body>Nenhuma ficha disponível neste aparelho.</Body>}
    {selection && <>
      <Body strong>{selection.template.name}</Body>
      {selection.template.entries.map(e => <Body key={e.exercise.id}>{e.exercise.name}</Body>)}
      <Button label="Confirmar envio da cópia" disabled={busy || waiting} onPress={() => void send()} />
      <Button quiet label="Escolher outra ficha" disabled={waiting} onPress={() => setSelection(undefined)} />
    </>}
    {!!failure && <Body>{failure}</Body>}
    <Button label="Cancelar" quiet disabled={waiting} onPress={() => { setOpen(false); setSelection(undefined); setFailure(''); }} />
  </Card>;
}

export function ReceivedFicha({ owner, pair, message }: { owner: string; pair: string; message: number }) {
  const [template, setTemplate] = useState<Template>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const writing = useRef(false);
  async function view() {
    if (writing.current || accountScope() !== owner) return;
    writing.current = true;
    setBusy(true);setError('');
    try {
      const doc = await sharedFicha(owner, 'read', { pair, id: message });
      setTemplate(importSharedTemplate(JSON.stringify(doc), crypto.randomUUID()));
    } catch { setError('Ficha indisponível ou incompatível com o catálogo desta versão.'); }
    finally { writing.current = false;setBusy(false); }
  }
  function save() {
    if (!template || writing.current || accountScope() !== owner || saved) return;
    try {
      repository(trainingDatabase(), owner).save(template);
      setSaved(true);setTemplate(undefined);
    } catch { setError('Não foi possível salvar a cópia neste aparelho.'); }
  }
  return <>
    <Body strong>Ficha compartilhada</Body>
    {saved ? <Body>Nova cópia salva nas suas fichas.</Body> : template ? <>
      <Body strong>{template.name}</Body>
      {template.entries.map(e => <Body key={e.exercise.id}>{e.exercise.name}</Body>)}
      <Body>A ficha foi compartilhada por um amigo. Você pode revisar e editar os valores do plano antes de usá-la.</Body>
      <Button label="Salvar nova cópia" onPress={save} />
      <Button quiet label="Fechar prévia" onPress={() => setTemplate(undefined)} />
    </> : <Button quiet label="Revisar ficha" disabled={busy} onPress={() => void view()} />}
    {!!error && <Body>{error}</Body>}
  </>;
}
