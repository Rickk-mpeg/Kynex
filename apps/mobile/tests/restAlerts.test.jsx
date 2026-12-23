import { expect, jest, test, afterEach } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';
import { AppState, Vibration } from 'react-native';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Notifications from 'expo-notifications';
import { migrate } from '../src/data/local';
import { repository, start, completeNext, pause } from '../src/strength/model';
import { useRestAlerts, cancelRestNotification } from '../src/strength/restAlerts';
import { trainingDatabase } from '../src/features/session';
jest.mock('../src/features/session', () => ({ trainingDatabase: jest.fn() }));
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  jest.clearAllMocks();
});
const plan = {
  id: 'p',
  revision: 1,
  name: 'teste',
  archived: false,
  entries: [
    {
      exercise: { id: 'e', name: 'exercício', muscle: 'grupo', equipment: '', instructions: '' },
      sets: '2',
      rest: '2',
      method: 'Tradicional',
      protocol: '',
    },
  ],
};
function setup(system = false) {
  const db = require('./database.cjs')();
  migrate(db);
  trainingDatabase.mockReturnValue(db);
  const repo = repository(db, 'a');
  repo.begin({ ...start('w', plan, Date.now()), backgroundAlerts: system });
  repo.change('w', (w) => completeNext(w, 0, 0, Date.now(), 'r'));
  return repo;
}
test('alerta direto tenta vibração e áudio uma vez, mesmo ao reabrir o observador', async () => {
  jest.useFakeTimers();
  AppState.currentState = 'active';
  const vibration = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {});
  const repo = setup();
  const h = await renderHook(() => useRestAlerts('a'));
  await act(async () => {
    await jest.advanceTimersByTimeAsync(2500);
  });
  expect(vibration).toHaveBeenCalledTimes(1);
  expect(setAudioModeAsync).toHaveBeenCalledWith(
    expect.objectContaining({ playsInSilentMode: false }),
  );
  expect(createAudioPlayer.mock.results[0].value.play).toHaveBeenCalledTimes(1);
  expect(repo.active().restAlert.status).toBe('claimed');
  await h.unmount();
  const again = await renderHook(() => useRestAlerts('a'));
  await act(async () => {
    await jest.advanceTimersByTimeAsync(3000);
  });
  expect(vibration).toHaveBeenCalledTimes(1);
  await again.unmount();
});
test('aviso local é agendado uma vez e pausa cancela sem disparo direto', async () => {
  jest.useFakeTimers();
  AppState.currentState = 'active';
  const vibration = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {});
  const repo = setup(true);
  const h = await renderHook(() => useRestAlerts('a'));
  await act(async () => {
    await jest.advanceTimersByTimeAsync(500);
  });
  expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  expect(Notifications.scheduleNotificationAsync.mock.calls[0][0]).toMatchObject({
    identifier: 'kynex-rest-r',
  });
  repo.change('w', (w) => pause(w, Date.now()));
  cancelRestNotification('r');
  await act(async () => {
    await jest.advanceTimersByTimeAsync(3000);
  });
  expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('kynex-rest-r');
  expect(vibration).not.toHaveBeenCalled();
  expect(repo.active().restUntil).toBeNull();
  await h.unmount();
});
