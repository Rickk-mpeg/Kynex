import { expect, jest, test } from '@jest/globals';
import { renderRouter, screen, fireEvent } from 'expo-router/testing-library';
import { trainingDatabase } from '../src/features/session';
import { repository } from '../src/strength/model';
import { remote } from '../src/data/remote';
jest.mock('../src/data/remote', () => ({ configured: true, remote: jest.fn() }));
jest.mock('expo-crypto', () => ({ randomUUID: require('node:crypto').randomUUID }));
jest.mock('expo-sqlite', () => {
  const db = require('./database.cjs')();
  return { openDatabaseSync: () => db };
});
test('private recovery journal, store and map share the signed-in profile without network', async () => {
  await renderRouter('./app');
  const press = async (text) => fireEvent.press(await screen.findByText(text));
  const open = async (label) => fireEvent.press(await screen.findByLabelText(label));
  await press('Iniciar demonstração');
  await open(/Ofensiva · 0 dias/);
  await press('Seg');
  await press('Qui');
  await press('Salvar dias protegidos');
  expect(await screen.findByText(/Próxima alteração em/)).toBeVisible();
  await press('‹ Voltar');
  await open('Meu perfil');
  await press('Diário de recuperação');
  await press('Evolução');
  await fireEvent.changeText(
    await screen.findByLabelText('O que você quer registrar?'),
    'Exemplo de anotação',
  );
  await press('Salvar anotação');
  await press('‹ Voltar');
  await press('Diário de recuperação');
  expect(await screen.findByText('Exemplo de anotação')).toBeVisible();
  await press('‹ Voltar');
  await press('Loja de recompensas');
  expect(await screen.findByText('0 XP disponíveis')).toBeVisible();
  await press('‹ Voltar');
  await press('Voltar');
  await open('Atividades');
  await press('Biblioteca');
  await press('Peitoral');
  expect(await screen.findByText('Limpar região · Peitoral')).toBeVisible();
  await press('Supino reto');
  await press('Registrar exercício avulso');
  const repo = repository(trainingDatabase(), 'demo-local');
  expect(repo.active()).toBeUndefined();
  await press('Iniciar primeira série');
  expect(repo.active().standalone).toBe(true);
  await open('Agenda');
  await open('Atividades');
  expect(await screen.findByText('Próxima série')).toBeVisible();
  expect(repo.read().history).toHaveLength(0);
  expect(remote).not.toHaveBeenCalled();
}, 60000);
