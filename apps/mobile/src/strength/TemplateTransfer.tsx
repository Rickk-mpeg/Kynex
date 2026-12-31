import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { Body, Button, Card, Field } from '../ui/kit';
import type { Exercise, Template } from './model';
import { Expand } from './parts';
import { exportLocalTemplate, exportSharedTemplate, importLocalTemplate, transferLimit } from './transfer';

export function TemplateRevisions({ read }: { read: () => Template[] }) {
  return <>
    {read().map((version) => (
      <Expand key={version.revision} name={'Versão ' + version.revision} detail={version.name + (version.archived ? ' · Arquivada' : '')}>
        {version.entries.map((entry) => (
          <Body key={entry.exercise.id}>{entry.exercise.name} · {entry.method} {entry.sets ? '· ' + entry.sets + ' séries' : ''} {entry.protocol ? '· ' + entry.protocol : ''}</Body>
        ))}
      </Expand>
    ))}
  </>;
}

export function TemplateExport({ template, custom }: {template: Template; custom: Exercise[]}) {
  const [data, setData] = useState('');
  const [failure, setFailure] = useState('');
  function encode(shared: boolean) {
    try {
      setData(shared ? exportSharedTemplate(template) : exportLocalTemplate(template, custom));
      setFailure('');
    } catch {
      setData('');
      setFailure('Não foi possível exportar esta ficha. Confira os exercícios e métodos. Use o backup privado se a ficha não for compatível.');
    }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([data], {type: 'application/json'}));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kynex-ficha.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  return <>
    <Body>O arquivo contém o nome e as escolhas da ficha. A cópia privada inclui observações do método. Nunca compartilhe dados pessoais.</Body>
    <Button quiet label="Gerar cópia privada" onPress={() => encode(false)} />
    <Button quiet label="Gerar cópia compartilhável" onPress={() => encode(true)} />
    {!!failure && <Body>{failure}</Body>}
    {!!data && <>
      <Field label="JSON da ficha" multiline editable={false} value={data} />
      <Body>Copie o conteúdo ou guarde o arquivo. Nenhuma informação será enviada automaticamente.</Body>
      {Platform.OS === 'web' && <Button quiet label="Baixar ficha JSON" onPress={download} />}
    </>}
  </>;
}

export function TemplateImport({ custom, save, cancel }: {custom: Exercise[]; save: (template: Template) => boolean; cancel: () => void}) {
  const [raw, setRaw] = useState('');
  const [preview, setPreview] = useState<Template>();
  const [error, setError] = useState('');
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  function setInput(text: string) {
    setRaw(text);
    setPreview(undefined);
    setError('');
  }
  function chooseFile() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async () => {
      try {
        const file = input.files?.[0];
        if (!file || !mounted.current) return;
        if (file.size > transferLimit * 4) throw Error('Tamanho');
        const text = await file.text();
        if (text.length > transferLimit) throw Error('Tamanho');
        if (mounted.current) setInput(text);
      } catch {
        if (mounted.current) {
          setInput('');
          setError('Não foi possível ler o arquivo. Confira o tamanho e o formato.');
        }
      }
    };
    input.click();
  }
  return <Card>
    {Platform.OS === 'web' && <Button quiet label="Selecionar ficha JSON" onPress={chooseFile} />}
    <Field label="Cole o JSON de uma ficha KYNEX" multiline value={raw} maxLength={transferLimit + 1} onChangeText={setInput} />
    <Body>A ficha será salva como nova cópia. Exercícios pessoais do arquivo serão registrados somente na ficha.</Body>
    <Button label="Revisar ficha" disabled={!raw.trim()} onPress={() => {
      try {
        setPreview(importLocalTemplate(raw, randomUUID(), custom));
        setError('');
      } catch {
        setPreview(undefined);
        setError('Ficha incompatível. Confira o formato, versão, tamanho, campos e exercícios.');
      }
    }} />
    {!!error && <Body>{error}</Body>}
    {preview && <>
      <Body strong>{preview.name}</Body>
      {preview.entries.map((entry) => <Body key={entry.exercise.id}>{entry.exercise.name} · {entry.method} {entry.sets && '· ' + entry.sets + ' séries registradas no plano'}</Body>)}
      <Button label="Salvar nova cópia" onPress={() => {
        if (save(preview)) {
          setPreview(undefined);
          setRaw('');
        }
      }} />
    </>}
    <Button quiet label="Cancelar" onPress={cancel} />
  </Card>;
}
