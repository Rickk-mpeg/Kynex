import { expect, jest, test } from '@jest/globals';
import { Alert } from 'react-native';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { localStore } from '../src/data/local';
import { initialize, trainingDatabase } from '../src/features/session';
import { syncProfile } from '../src/data/profile';

jest.setTimeout(60000);
jest.mock('../src/features/demo', () => ({ demo: false }));
jest.mock('expo-sqlite', () => {
  const db = require('./database.cjs')();
  return { openDatabaseSync: () => db };
});
jest.mock('expo-secure-store', () => {
  const values = new Map();
  return {
    setItemAsync: async (key, value) => values.set(key, value),
    deleteItemAsync: async (key) => values.delete(key),
    getItemAsync: async (key) => values.get(key) ?? null,
  };
});
let mockChangeNetwork;
jest.mock('expo-network', () => ({
  getNetworkStateAsync: async () => ({ isConnected: false }),
  addNetworkStateListener: (listener) => {
    mockChangeNetwork = listener;
    return { remove() {} };
  },
}));
jest.mock('../src/data/profile', () => ({ syncProfile: jest.fn() }));
jest.mock('../src/data/remote', () => {
  const user = { id: 'a' };
  const session = { user, access_token: 'test', refresh_token: 'test' };
  return {
    configured: true,
    sessionKey: 'session',
    ownerKey: 'owner',
    recoveryKey: 'recovery',
    remote: () => ({
      rpc: async (name, { op, candidate, expected, display_label, zone }) => {
        if (
          name === 'finish_profile' &&
          expected === user.id &&
          display_label === 'Teste' &&
          zone
        ) {
          if (candidate === 'em_uso') return { data: { error: 'taken' } };
          if (candidate === 'teste_1')
            return { data: { id: expected, display_name: display_label, timezone: zone } };
        }
        if (name !== 'account_identity' || op !== 'claim' || candidate !== 'teste_1')
          throw Error('unexpected RPC');
        return { data: { handle: candidate } };
      },
      auth: {
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
        async signInWithPassword({ email }) {
          user.id = email === 'outra@example.com' ? 'b' : 'a';
          await require('expo-secure-store').setItemAsync('session', JSON.stringify(session));
          return { data: { session } };
        },
        getUser: async () => ({ data: { user } }),
        signOut: async () => ({}),
      },
    }),
  };
});

test('protege rotas, reserva usuário online e retoma perfil pendente offline, sincroniza e sai da conta', async () => {
  syncProfile.mockImplementation(async (_, id, pending) => pending);
  await renderRouter('./app', { initialUrl: '/perfil' });
  expect(await screen.findByText('Conecte-se para o primeiro acesso.')).toBeVisible();
  expect(screen.queryByText('Meu perfil')).toBeNull();
  await act(() => mockChangeNetwork({ isConnected: true }));
  await fireEvent.changeText(screen.getByLabelText('E-mail'), 'a@example.com');
  await fireEvent.changeText(screen.getByLabelText('Senha'), 'test-only');
  await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
  const name = await screen.findByLabelText('Nome de exibição');
  await act(() => mockChangeNetwork({ isConnected: false }));
  await fireEvent.changeText(name, 'Teste');
  await fireEvent.press(screen.getByText('Escuro'));
  await fireEvent.changeText(screen.getByLabelText('Usuário único'), 'Teste_1');
  await fireEvent.press(screen.getByText('Concluir'));
  expect(screen.queryByText(/Perfil salvo neste aparelho/)).toBeNull();
  await act(() => mockChangeNetwork({ isConnected: true }));
  await fireEvent.changeText(screen.getByLabelText('Usuário único'), 'Em_uso');
  await fireEvent.press(screen.getByText('Concluir'));
  expect(await screen.findByText(/já está em uso/)).toBeVisible();
  expect(localStore(trainingDatabase()).read('a').profile).toBeFalsy();
  await fireEvent.changeText(screen.getByLabelText('Usuário único'), 'Teste_1');
  await fireEvent.press(screen.getByText('Concluir'));
  expect(await screen.findByLabelText('Atividades')).toBeVisible();
  // A nova transação já confirmou o perfil. Simular também uma fila legada da 0.5.5.
  const cache = localStore(trainingDatabase());
  const created = cache.read('a');
  expect(created.pending).toBe(false);
  expect(created.profile.display_name).toBe('Teste');
  cache.save(created.profile, true);
  await act(() => mockChangeNetwork({ isConnected: false }));
  await act(async () => {
    await initialize();
  });
  expect(await screen.findByText(/Perfil salvo neste aparelho/)).toBeVisible();
  expect(screen.getByText(/Perfil salvo neste aparelho/)).toBeVisible();
  syncProfile.mockRejectedValueOnce(new Error('Interrupção simulada'));
  await act(() => mockChangeNetwork({ isConnected: true }));
  expect(await screen.findByText('Sincronizar novamente')).toBeVisible();
  expect(screen.getByText(/Perfil salvo neste aparelho/)).toBeVisible();
  await fireEvent.press(screen.getByText('Sincronizar novamente'));
  await waitFor(() => expect(screen.queryByText(/Perfil salvo neste aparelho/)).toBeNull());
  expect(syncProfile).toHaveBeenLastCalledWith(
    expect.anything(),
    'a',
    expect.objectContaining({ display_name: 'Teste' }),
  );
  for (const [tab, content] of [
    ['Atividades', 'Nenhuma atividade'],
    ['Personal', 'Gerar plano'],
    ['Agenda', 'Organizar a semana'],
    ['Social', 'Social na web'],
  ]) {
    await fireEvent.press(screen.getByLabelText(tab));
    expect(await screen.findByText(content)).toBeVisible();
  }
  await fireEvent.press(screen.getByLabelText('Início'));
  await fireEvent.press(screen.getByLabelText('Meu perfil'));
  expect(await screen.findByRole('radio', { name: 'Escuro' })).toBeChecked();
  await fireEvent.press(screen.getByText('Claro'));
  expect(screen.getByRole('radio', { name: 'Claro' })).toBeChecked();
  await fireEvent.press(screen.getByText('Usar tema do sistema'));
  expect(screen.getByRole('radio', { name: 'Usar tema do sistema' })).toBeChecked();
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await fireEvent.press(screen.getByText('Sair da conta'));
  await act(async () => {
    await alert.mock.calls[0][2][1].onPress();
  });
  expect(await screen.findByLabelText('E-mail')).toBeVisible();
  expect(screen.queryByText('Teste')).toBeNull();
});

test('saída durante o onboarding descarta o e-mail digitado no formulário', async () => {
  syncProfile.mockResolvedValue(null);
  await renderRouter('./app');
  const email = await screen.findByLabelText('E-mail');
  await act(() => mockChangeNetwork({ isConnected: true }));
  await fireEvent.changeText(email, 'outra@example.com');
  await fireEvent.changeText(screen.getByLabelText('Senha'), 'test-only');
  await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
  await fireEvent.press(await screen.findByText('Sair'));
  expect(await screen.findByLabelText('E-mail')).toHaveDisplayValue('');
});
