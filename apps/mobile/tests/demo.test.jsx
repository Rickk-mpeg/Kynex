import { expect, jest, test } from '@jest/globals';
import { Alert } from 'react-native';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { openDatabaseSync } from 'expo-sqlite';
import { initialize } from '../src/features/session';
import { remote } from '../src/data/remote';

jest.mock('../src/data/remote', () => ({ configured: true, remote: jest.fn() }));
jest.mock('expo-sqlite', () => {
  const db = require('./database.cjs')();
  return { openDatabaseSync: jest.fn(() => db) };
});

test('demonstração isolada persiste perfil e tema até reiniciar', async () => {
  await renderRouter('./app');
  expect(await screen.findByLabelText('Nome de exibição')).toHaveDisplayValue('Alex');
  expect(openDatabaseSync).toHaveBeenCalledWith('kynex-demo.db');
  await fireEvent.changeText(screen.getByLabelText('Nome de exibição'), 'Sol');
  await fireEvent.press(screen.getByText('Escuro'));
  await fireEvent.press(screen.getByText('Iniciar demonstração'));
  expect(await screen.findByText(/Sol!/)).toBeVisible();
  await act(async () => { await initialize(); });
  expect(screen.queryByText(/Envio pendente/)).toBeNull();
  await fireEvent.press(screen.getByLabelText('Meu perfil'));
  expect(await screen.findByText('Sol')).toBeVisible();
  expect(screen.getByRole('radio', { name: 'Escuro' })).toBeChecked();
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await fireEvent.press(screen.getByText('Reiniciar demonstração'));
  await act(async () => { await alert.mock.calls[0][2][1].onPress(); });
  expect(await screen.findByLabelText('Nome de exibição')).toHaveDisplayValue('Alex');
  expect(screen.getByRole('radio', { name: 'Usar tema do sistema' })).toBeChecked();
  expect(remote).not.toHaveBeenCalled();
});
