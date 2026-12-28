import { useState, useCallback, useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Body, Button, Card } from '../ui/kit';
import { Expand } from '../strength/parts';
import { getItemAsync, setItemAsync } from '../data/credentials';
import { permission, type State, type Permission } from './devicePermissions';

const labels: Record<State, string> = {
  granted: 'permitida',
  denied: 'bloqueada',
  prompt: 'aguardando sua escolha',
  unknown: 'sem confirmação',
  unsupported: 'indisponível neste ambiente',
  install: 'exige o app na Tela de Início',
};

function Control({ kind }: { kind: Permission }) {
  const [state, set] = useState<State>();
  const [busy, wait] = useState(false);
  const generation = useRef(0);
  const check = useCallback(async (request = false) => {
    const current = ++generation.current;
    wait(true);
    const result = await permission(kind, request).catch(() => 'unknown' as const);
    if (generation.current === current) {
      set(result);
      wait(false);
    }
  }, [kind]);
  useFocusEffect(useCallback(() => {
    void check();
    const sub = AppState.addEventListener('change', (value) => {
      if (value === 'active') void check();
    });
    return () => {
      generation.current++;
      sub.remove();
    };
  }, [check]));
  const location = kind === 'location';
  return (
    <>
      <Body strong>
        {location ? 'Localização' : 'Notificação'} · {busy || !state ? 'verificando…' : labels[state]}
      </Body>
      <Body>
        {location
          ? 'Para registrar corrida, caminhada ou pedal com a tela aberta. No navegador, o teste descarta a posição. Sua rota é privada por padrão.'
          : 'Para avisar quando o descanso terminar, se você ativar o alerta no treino. O navegador pode suspender avisos em segundo plano.'}
      </Body>
      {state === 'install' && (
        <Body>No Safari, toque em Compartilhar e em Adicionar à Tela de Início. Abra pelo novo ícone.</Body>
      )}
      {state === 'denied' && (
        <Body>
          {Platform.OS === 'web'
            ? 'Revise as permissões do site no navegador e os ajustes do sistema. Depois, atualize o estado.'
            : 'Abra as permissões da KYNEX nos ajustes do aparelho e volte aqui.'}
        </Body>
      )}
      {(state === 'prompt' || state === 'unknown') && (
        <Button
          label={location ? 'Permitir localização' : 'Permitir notificações'}
          disabled={busy}
          onPress={() => void check(true)}
        />
      )}
      {(state === 'granted' || state === 'denied' || state === 'unknown') && (
        <Button
          quiet
          label={location ? 'Atualizar estado da localização' : 'Atualizar estado das notificações'}
          disabled={busy}
          onPress={() => void check()}
        />
      )}
    </>
  );
}

function Controls() {
  return (
    <>
      <Control kind="location" />
      <Control kind="notifications" />
    </>
  );
}

export function PermissionSettings() {
  return (
    <Expand name="Permissões" detail="Localização e notificações neste aparelho">
      <Controls />
    </Expand>
  );
}

export function PermissionOnboarding({ owner }: { owner: string }) {
  const key = 'kynex.permissions.v1.' + owner;
  const [visible, show] = useState(false);
  useEffect(() => {
    let active = true;
    async function open() {
      if (!(await getItemAsync(key)) && active) show(true);
    }
    void open().catch(() => {});
    return () => { active = false; };
  }, [key]);
  function close() {
    show(false);
    void Promise.resolve(setItemAsync(key, 'seen')).catch(() => {});
  }
  if (!visible) return null;
  return (
    <Card>
      <Body strong>Primeiro acesso · Permissões opcionais</Body>
      <Body>Você pode alterar cada escolha em Meu perfil → Permissões.</Body>
      <Controls />
      <Button label="Concluir configuração" onPress={close} />
      <Button quiet label="Pular e configurar depois" onPress={close} />
    </Card>
  );
}
