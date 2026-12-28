import { expect, jest, test } from '@jest/globals';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { trainingDatabase } from '../src/features/session';
import { tracks } from '../src/activity/repository';
import { begin, transition } from '../src/activity/track';
import { streakStore } from '../src/journey/streak';

jest.mock('../src/data/remote', () => ({ configured: false, remote: jest.fn() }));
jest.mock('expo-sqlite', () => {
  const db = require('./database.cjs')();
  return { openDatabaseSync: () => db };
});

test('GPS offline mostra a semana após salvar e não celebra o segundo registro', async () => {
  await renderRouter('./app');
  const press = async (text) => fireEvent.press(await screen.findByText(text));
  await press('Iniciar demonstração');
  const db = trainingDatabase();
  const owner = 'demo-local';
  const saveReview = id => {
    const end = Date.now();
    const fake = { lat: 0, lon: 0, at: end - 60000, alt: null, accuracy: 4 };
    const t = transition(begin(id, 'Caminhada', fake.at), 'review', end);
    tracks(db, owner).checkpoint({
      ...t, meters: 60, points: [fake, { ...fake, at: end, lon: 0.00054 }],
    });
  };
  saveReview('a');
  await fireEvent.press(await screen.findByLabelText('Atividades'));
  await press('Salvar atividade');
  expect(await screen.findByText('Ofensiva acesa · 1 dia')).toBeVisible();
  expect(await screen.findByLabelText(/Hoje, .* · Atividade registrada/)).toBeVisible();
  await press('Ver histórico');
  saveReview('b');
  await press('Cardio');
  await press('Salvar atividade');
  expect(await screen.findByText('Treinos finalizados')).toBeVisible();
  expect(screen.queryByText(/Ofensiva acesa/)).toBeNull();
  expect(streakStore(db, owner).read().count).toBe(1);
  expect(tracks(db, owner).history()).toHaveLength(2);
}, 60000);
