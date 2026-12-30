import { expect, jest, test } from '@jest/globals';
import { renderRouter, screen, fireEvent } from 'expo-router/testing-library';
import { trainingDatabase } from '../src/features/session';
import { repository } from '../src/strength/model';
import { exportSharedTemplate } from '../src/strength/transfer';
import { catalog } from '../src/strength/catalog';
import { remote } from '../src/data/remote';
jest.mock('../src/data/remote', () => ({ configured: true, remote: jest.fn() }));
jest.mock('expo-crypto', () => ({ randomUUID: require('node:crypto').randomUUID }));
jest.mock('expo-sqlite', () => {
  const db = require('./database.cjs')();
  return { openDatabaseSync: () => db };
});
test('importa ficha em demonstração offline só após prévia e confirmação', async () => {
  await renderRouter('./app');
  const press = async (text) => fireEvent.press(await screen.findByText(text));
  await press('Iniciar demonstração');
  await fireEvent.press(await screen.findByLabelText('Atividades'));
  await press('Importar ficha');
  const field = await screen.findByLabelText('Cole o JSON de uma ficha KYNEX');
  await fireEvent.changeText(field, '{}');
  await press('Revisar ficha');
  expect(await screen.findByText(/Ficha incompatível/)).toBeVisible();
  const repo = repository(trainingDatabase(), 'demo-local');
  expect(repo.read().templates).toHaveLength(0);
  const raw = exportSharedTemplate({
    id:'origem', name:'Ficha recebida', archived:false, revision:0,
    entries:[{exercise:catalog[0],method:'Tradicional',protocol:'privado',sets:'',rest:''}],
  });
  await fireEvent.changeText(field, raw);
  await press('Revisar ficha');
  expect(await screen.findByText('Ficha recebida')).toBeVisible();
  expect(repo.read().templates).toHaveLength(0);
  await press('Salvar nova cópia');
  expect(repo.read().templates).toHaveLength(1);
  expect(repo.read().templates[0].id).not.toBe('origem');
  expect(repo.read().templates[0].entries[0].protocol).toBe('');
  expect(remote).not.toHaveBeenCalled();
}, 60000);
