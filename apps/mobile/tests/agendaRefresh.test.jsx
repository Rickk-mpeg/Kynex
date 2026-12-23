import { expect, jest, test } from '@jest/globals';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { trainingDatabase } from '../src/features/session';
import { changed } from '../src/data/trainingChanges';
import { repository, start, completeNext } from '../src/strength/model';
import { catalog } from '../src/strength/catalog';
import { remote } from '../src/data/remote';

jest.mock('../src/data/remote', () => ({ configured: true, remote: jest.fn() }));
jest.mock('expo-sqlite', () => {
  const db = require('./database.cjs')();
  return { openDatabaseSync: () => db };
});

test('Agenda and Home refresh the same completed day without replaying ignition', async () => {
  await renderRouter('./app');
  await fireEvent.press(await screen.findByText('Iniciar demonstração'));
  await fireEvent.press(await screen.findByLabelText('Agenda'));
  expect(await screen.findByLabelText(/Ofensiva · 0 dias/)).toBeVisible();
  const repo = repository(trainingDatabase(), 'demo-local');
  const t = {
    id: 'plan',
    revision: 1,
    name: 'Treino na agenda',
    archived: false,
    entries: [{ exercise: catalog[0], sets: '1', rest: '0', method: 'Tradicional', protocol: '' }],
  };
  await act(async () => {
    const now = Date.now();
    const w = start('session', t, now - 5000);
    repo.begin(w);
    repo.change(w.id, (v) => completeNext(v, 0, 0, now - 1000, 'rest'));
    repo.finish(w, now);
    changed('demo-local');
  });
  expect(await screen.findByText(/✓ Treino na agenda/)).toBeVisible();
  expect(screen.getByLabelText(/Ofensiva · 1 dia · ativa hoje/)).toBeVisible();
  expect(screen.getByText(/Supino reto · 1 série/)).toBeVisible();
  const reads = jest.spyOn(trainingDatabase(), 'getAllSync');
  await fireEvent.press(screen.getByText('Ver semana'));
  expect(screen.getByText('Ver mês')).toBeVisible();
  expect(reads.mock.calls.filter(([sql]) => /strength_records|streak_days/.test(sql))).toHaveLength(
    0,
  );
  reads.mockRestore();
  await fireEvent.press(screen.getByLabelText('Início'));
  expect(await screen.findByLabelText(/Ofensiva · 1 dia · ativa hoje/)).toBeVisible();
  expect(screen.queryByText('Parabéns por mais um dia na ativa!')).toBeNull();
  expect(remote).not.toHaveBeenCalled();
}, 60000);
