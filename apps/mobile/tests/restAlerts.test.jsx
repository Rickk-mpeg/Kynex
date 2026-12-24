import { expect, jest, test, afterEach } from '@jest/globals';
import { Session } from '../src/strength/Session';
import { Profiler } from 'react';
import { act, render, renderHook } from '@testing-library/react-native';
import { AppState, Platform, Vibration } from 'react-native';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Notifications from 'expo-notifications';
import { migrate } from '../src/data/local';
import { repository, start, completeNext, pause } from '../src/strength/model';
import { useRestAlerts, cancelRestNotification, requestBackgroundAlerts } from '../src/strength/restAlerts';
import { trainingDatabase } from '../src/features/session';
jest.mock('../src/features/session', () => ({
  trainingDatabase: jest.fn(),
  useSession: () => ({}),
}));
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
test('requests notification permission on both platforms and creates an Android channel only on Android', async () => {
  Notifications.getPermissionsAsync.mockResolvedValueOnce({ granted: false });
  expect(await requestBackgroundAlerts()).toBe(true);
  expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledTimes(
    Platform.OS === 'android' ? 1 : 0,
  );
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
  expect(Notifications.scheduleNotificationAsync.mock.calls[0][0].trigger.channelId).toBe(
    Platform.OS === 'android' ? 'kynex-rest-v1' : undefined,
  );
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

test('foreground after suspension plays once and records completion', async () => {
  jest.useFakeTimers();
  AppState.currentState = 'background';
  const vibration = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {});
  const repo = setup();
  const h = await renderHook(() => useRestAlerts('a'));
  await act(async () => {
    await jest.advanceTimersByTimeAsync(10000);
  });
  expect(vibration).not.toHaveBeenCalled();
  expect(repo.active().timer.status).toBe('completed');
  AppState.currentState = 'active';
  await act(async () => {
    require('../src/data/trainingChanges').changed('a');
    await jest.advanceTimersByTimeAsync(5000);
  });
  expect(vibration).toHaveBeenCalledTimes(1);
  await h.unmount();
});
test('denied notification permission falls back to independent haptics', async () => {
  jest.useFakeTimers();
  AppState.currentState = 'active';
  Notifications.getPermissionsAsync.mockResolvedValueOnce({ granted: false });
  setAudioModeAsync.mockRejectedValueOnce(Error('no audio'));
  const vibration = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {});
  setup(true);
  const h = await renderHook(() => useRestAlerts('a'));
  await act(async () => {
    await jest.advanceTimersByTimeAsync(5000);
  });
  expect(vibration).toHaveBeenCalledTimes(1);
  expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  await h.unmount();
});
test('a native rest cancelled on unmount is rescheduled once before its deadline', async () => {
  jest.useFakeTimers();
  AppState.currentState = 'active';
  const vibration = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {});
  setup(true);
  const h = await renderHook(() => useRestAlerts('a'));
  await h.unmount();
  const restored = await renderHook(() => useRestAlerts('a'));
  await act(async () => {
    await jest.advanceTimersByTimeAsync(4000);
  });
  expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
  expect(vibration).not.toHaveBeenCalled();
  await restored.unmount();
});

test('native ownership survives dismissal and restart after deadline without direct replay', async () => {
  jest.useFakeTimers();
  AppState.currentState = 'active';
  const vibration = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {});
  const repo = setup(true);
  let atDispatch;
  Notifications.scheduleNotificationAsync.mockImplementationOnce(async ({ identifier }) => {
    atDispatch = repo.active().restAlert.status;
    return identifier;
  });
  const h = await renderHook(() => useRestAlerts('a'));
  expect(atDispatch).toBe('claimed');
  await h.unmount();
  await act(async () => {
    await jest.advanceTimersByTimeAsync(3000);
  });
  const restored = await renderHook(() => useRestAlerts('a'));
  expect(repo.active().timer.status).toBe('completed');
  expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  expect(vibration).not.toHaveBeenCalled();
  await restored.unmount();
});
test('failed native scheduling returns ownership to the foreground before expiry', async () => {
  jest.useFakeTimers();
  AppState.currentState = 'active';
  const vibration = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {});
  Notifications.scheduleNotificationAsync.mockRejectedValueOnce(Error('unavailable'));
  const repo = setup(true);
  const h = await renderHook(() => useRestAlerts('a'));
  expect(repo.active().restAlert.mode).toBe('direct');
  await act(async () => {
    await jest.advanceTimersByTimeAsync(3500);
  });
  expect(vibration).toHaveBeenCalledTimes(1);
  await h.unmount();
});

test('stalled permission query cannot suppress the foreground deadline or replay it', async () => {
  jest.useFakeTimers();
  AppState.currentState = 'active';
  const vibration = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {});
  let resolve;
  Notifications.getPermissionsAsync.mockImplementationOnce(
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  const repo = setup(true);
  const h = await renderHook(() => useRestAlerts('a'));
  await act(async () => {
    await jest.advanceTimersByTimeAsync(2200);
  });
  expect(repo.active().timer.status).toBe('completed');
  expect(vibration).toHaveBeenCalledTimes(1);
  await act(async () => {
    resolve({ granted: true });
    require('../src/data/trainingChanges').changed('a');
    await jest.advanceTimersByTimeAsync(3000);
  });
  expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  expect(vibration).toHaveBeenCalledTimes(1);
  await h.unmount();
});

test('pausing the workout during permission lookup cancels both alert paths', async () => {
  jest.useFakeTimers();
  AppState.currentState = 'active';
  const vibration = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {});
  Notifications.getPermissionsAsync.mockImplementationOnce(() => new Promise(() => {}));
  const repo = setup(true);
  const h = await renderHook(() => useRestAlerts('a'));
  repo.change('w', (w) => pause(w, Date.now()));
  await act(async () => {
    require('../src/data/trainingChanges').changed('a');
    await jest.advanceTimersByTimeAsync(3000);
  });
  expect(repo.active().timer.status).toBe('idle');
  expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  expect(vibration).not.toHaveBeenCalled();
  await h.unmount();
});

test('timestamp state overrides a stale legacy deadline for both UI and alert delivery', async () => {
  jest.useFakeTimers();
  AppState.currentState = 'active';
  const vibration = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {});
  const repo = setup();
  repo.change('w', (w) => ({ ...w, restUntil: null }));
  const h = await renderHook(() => useRestAlerts('a'));
  expect(require('../src/strength/model').seconds(repo.active(), Date.now()).rest).toBe(2);
  await act(async () => {
    await jest.advanceTimersByTimeAsync(2400);
  });
  expect(repo.active().timer.status).toBe('completed');
  expect(vibration).toHaveBeenCalledTimes(1);
  await h.unmount();
});

test('exercise form stays idle until rest expires, then enables the next set', async () => {
  jest.useFakeTimers();
  const repo = setup();
  const commits = jest.fn();
  const view = await render(
    <Profiler id="form" onRender={commits}>
      <Session
        workout={repo.active()}
        history={[]}
        update={jest.fn()}
        finish={jest.fn()}
        discard={jest.fn()}
      />
    </Profiler>,
  );
  const next = () => view.getByRole('button', { name: 'Próxima série' });
  expect(next()).toBeDisabled();
  commits.mockClear();
  await act(async () => {
    await jest.advanceTimersByTimeAsync(1750);
  });
  expect(commits).not.toHaveBeenCalled();
  await act(async () => {
    await jest.advanceTimersByTimeAsync(250);
  });
  expect(next()).toBeEnabled();
  await view.unmount();
});
