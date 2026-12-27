import { expect, jest, test } from '@jest/globals';
import { renderRouter, screen, fireEvent } from 'expo-router/testing-library';
import { trainingDatabase } from '../src/features/session';
import { repository } from '../src/strength/model';
import { remote } from '../src/data/remote';
import { plans } from '../src/personal/repository';
jest.mock('../src/data/remote', () => ({ configured: true, remote: jest.fn() }));
jest.mock('expo-crypto', () => ({ randomUUID: require('node:crypto').randomUUID }));
jest.mock('expo-sqlite', () => {
  const db = require('./database.cjs')();
  return { openDatabaseSync: () => db };
});
test('offline Personal onboarding, plan preview, calendar and explicit start', async () => {
  await renderRouter('./app');
  const press = async (text) => fireEvent.press(await screen.findByText(text));
  const tab = async (label) => fireEvent.press(await screen.findByLabelText(label));
  await press('Iniciar demonstração');
  expect(await screen.findByText('Começar com Personal')).toBeVisible();
  await tab('Agenda');
  expect(
    await screen.findByText('Você ainda não tem treinos. Faça um treino em Personal'),
  ).toBeVisible();
  await tab('Personal');
  expect(await screen.findByRole('button', { name: 'Gerar plano' })).toBeDisabled();
  await press('Editar perfil de treino');
  for (const text of ['Iniciante', 'Segunda', 'Quinta', '45', 'Academia completa'])
    await press(text);
  await fireEvent.press(screen.getAllByText('Hipertrofia')[0]);
  await press('Salvar perfil de treino');
  await press('Gerar plano');
  const repo = repository(trainingDatabase(), 'demo-local');
  expect(repo.read().templates).toHaveLength(0);
  expect(await screen.findByText('Repetir semanalmente na Agenda')).toBeVisible();
  await press('Salvar plano');
  expect(repo.active()).toBeUndefined();
  expect(plans(trainingDatabase(), 'demo-local', () => 'id').list()[0].active).toBe(true);
  await tab('Agenda');
  expect(await screen.findByLabelText(/Ofensiva · 0 dias/)).toBeVisible();
  await tab('Atividades');
  await press('Treino A · Segunda');
  await press('Visualizar treino');
  expect(repo.active()).toBeUndefined();
  await tab('Início');
  expect(screen.queryByText('Começar com Personal')).toBeNull();
  await press('Abrir Atividades');
  expect(repo.active()).toBeUndefined();
  await press('Iniciar primeira série');
  expect(repo.active().planRevision).toBe(1);
  expect(repo.active().eventId).toBeTruthy();
  const reads = jest.spyOn(trainingDatabase(), 'getAllSync');
  await press('Próxima série');
  await press('Pausar descanso');
  expect(repo.active().timer.status).toBe('paused');
  await press('+15 s');
  await press('Retomar descanso');
  await press('Pular descanso');
  expect(repo.active().timer.status).toBe('idle');
  const historyReads = reads.mock.calls.filter(
    ([sql, ...args]) =>
      sql.includes('strength_records') && (args.includes('history') || sql.includes("'history'")),
  );
  expect(historyReads).toHaveLength(0);
  reads.mockRestore();
  expect(remote).not.toHaveBeenCalled();
}, 90000);
