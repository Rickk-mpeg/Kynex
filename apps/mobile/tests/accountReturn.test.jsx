import { expect, jest, test } from '@jest/globals';
import { Platform } from 'react-native';
import { initialize } from '../src/features/session';
import { remote } from '../src/data/remote';

jest.mock('../src/features/demo', () => ({ demo: false }));
jest.mock('expo-sqlite', () => {
  const db = require('./database.cjs')();
  return { openDatabaseSync: () => db };
});
jest.mock('../src/data/credentials', () => ({
  getItemAsync: async key => ({
    owner: 'qa-a',
    session: JSON.stringify({ user: { id: 'qa-a' }, access_token: 'test', refresh_token: 'test' }),
  })[key],
}));
jest.mock('expo-network', () => ({ getNetworkStateAsync: async () => ({ isConnected: true }) }));
jest.mock('../src/data/profile', () => ({ syncProfile: async () => null }));
jest.mock('../src/data/remote', () => {
  const auth = {
    getUser: jest.fn(async () => ({ data: { user: { id: 'qa-a' } } })),
    exchangeCodeForSession: jest.fn(),
  };
  return { configured: true, ownerKey: 'owner', sessionKey: 'session', recoveryKey: 'recovery', remote: () => ({ auth }) };
});

test('retorno web limpa o código e preserva o titular conectado, inclusive se o link for de outra conta', async () => {
  const os = Platform.OS;
  const original = Object.getOwnPropertyDescriptors(globalThis);
  const replaceState = jest.fn();
  const storage = { getItem: jest.fn(), removeItem: jest.fn(), setItem: jest.fn() };
  try {
    Platform.OS = 'web';
    const origin = 'https://example.org';
    Object.defineProperties(globalThis, {
      history: { configurable: true, value: { replaceState, state: null } },
      localStorage: { configurable: true, value: storage },
      location: { configurable: true, value: new URL(origin + '/conta/?code=other-account&sb_flow_id=other') },
    });
    await initialize();
    expect(replaceState).toHaveBeenCalledWith(null, '', '/conta/');
    expect(remote().auth.getUser).toHaveBeenCalled();
    expect(remote().auth.exchangeCodeForSession).not.toHaveBeenCalled();
    expect(storage.removeItem).not.toHaveBeenCalled();
    expect(storage.setItem).not.toHaveBeenCalled();
  } finally {
    Platform.OS = os;
    for (const key of ['history', 'localStorage', 'location']) {
      if (original[key]) Object.defineProperty(globalThis, key, original[key]);
      else delete globalThis[key];
    }
  }
});
