import { expect, jest, test } from '@jest/globals';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { trainingDatabase } from '../src/features/session';
import { streakStore } from '../src/journey/streak';

jest.mock('../src/data/remote', () => ({ configured: false, remote: jest.fn() }));
jest.mock('expo-sqlite', () => {
  const db = require('./database.cjs')();
  return { openDatabaseSync: () => db };
});

test('gamificação pode ser ocultada sem ocultar o registro e a agenda', async () => {
  await renderRouter('./app');
  await fireEvent.press(await screen.findByText('Iniciar demonstração'));
  await fireEvent.press(await screen.findByLabelText(/Ofensiva · 0 dias/));
  await fireEvent(screen.getByLabelText('Gamificação'), 'valueChange', false);
  expect(streakStore(trainingDatabase(), 'demo-local').gamificationEnabled()).toBe(false);
  expect(await screen.findByText('Salvar dias protegidos')).toBeVisible();
  expect(screen.queryByText('Metas e marcos')).toBeNull();
  await fireEvent.press(screen.getByText('‹ Voltar'));
  expect(screen.queryByLabelText(/Ofensiva ·/)).toBeNull();
  expect(screen.queryByLabelText('Abrir progressão')).toBeNull();
  await fireEvent.press(screen.getByLabelText('Agenda'));
  expect(await screen.findByText('Ver semana')).toBeVisible();
  expect(screen.queryByLabelText(/Ofensiva ·/)).toBeNull();
  await fireEvent.press(screen.getByLabelText('Atividades'));
  expect(await screen.findByText('Criar ficha')).toBeVisible();
  await fireEvent.press(screen.getByLabelText("Início"));
  await fireEvent.press(await screen.findByText("Preferências da ofensiva"));
  await fireEvent(screen.getByLabelText("Gamificação"), "valueChange", true);
  expect(streakStore(trainingDatabase(), "demo-local").gamificationEnabled()).toBe(true);
  expect(await screen.findByText("Metas e marcos")).toBeVisible();
}, 60000);
