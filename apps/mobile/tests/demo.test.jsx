import { expect, jest, test } from '@jest/globals';
import { Alert } from 'react-native';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { openDatabaseSync } from 'expo-sqlite';
import { initialize } from '../src/features/session';
import { remote } from '../src/data/remote';

jest.setTimeout(60000);
jest.mock('../src/data/remote', () => ({ configured: true, remote: jest.fn() }));
jest.mock('expo-crypto', () => ({ randomUUID: require('node:crypto').randomUUID }));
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
  await act(async () => {
    await initialize();
  });
  expect(screen.queryByText(/Envio pendente/)).toBeNull();
  await fireEvent.press(screen.getByLabelText('Meu perfil'));
  expect(await screen.findByText('Sol')).toBeVisible();
  expect(screen.getByRole('radio', { name: 'Escuro' })).toBeChecked();
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await fireEvent.press(screen.getByText('Reiniciar demonstração'));
  await act(async () => {
    await alert.mock.calls[0][2][1].onPress();
  });
  expect(await screen.findByLabelText('Nome de exibição')).toHaveDisplayValue('Alex');
  expect(screen.getByRole('radio', { name: 'Usar tema do sistema' })).toBeChecked();
  expect(remote).not.toHaveBeenCalled();
});

test('cria ficha pela pesquisa, registra uma série, pausa e fecha no histórico', async () => {
  await renderRouter('./app');
  const press = async (text) => fireEvent.press(await screen.findByText(text));
  await press('Iniciar demonstração');
  await fireEvent.press(await screen.findByLabelText('Atividades'));
  await press('Criar ficha');
  await fireEvent.changeText(screen.getByLabelText('Nome da ficha'), 'Minha ficha');
  await press('+ Adicionar exercício');
  await fireEvent.changeText(screen.getByLabelText('Buscar exercício'), 'supino reto');
  await press('Supino reto');
  await press('Adicionar à ficha');
  await press('Pirâmide');
  await fireEvent.changeText(screen.getByLabelText('Descanso em segundos (opcional)'), '30');
  await press('Salvar ficha');
  await press('Minha ficha');
  await press('Iniciar treino');
  await fireEvent.changeText(screen.getByLabelText('Repetições'), '3');
  await press('Concluir série');
  await press('Pausar');
  await press('Retomar');
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await press('Finalizar treino');
  await act(async () => {
    alert.mock.calls.at(-1)[2][1].onPress();
  });
  expect(await screen.findByText('Treino concluído')).toBeVisible();
  await press('Ver histórico');
  expect(await screen.findByText('Treinos finalizados')).toBeVisible();
  await press('Supino reto');
  expect(await screen.findByText('Total de repetições por sessão')).toBeVisible();
  await fireEvent.press(screen.getByLabelText("Agenda"));
  await press("Ver semana");
  await press("Repetir por 4 semanas");
  await press("Planejar treino");
  expect(await screen.findByText("Treino · Remover")).toBeVisible();
  await fireEvent.press(screen.getByLabelText("Início"));
  expect(await screen.findByText(/1 treinos concluídos · 40 XP/)).toBeVisible();
}, 20000);
