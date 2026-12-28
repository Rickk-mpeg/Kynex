import { expect, jest, test } from '@jest/globals';
import { Alert } from 'react-native';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { openDatabaseSync } from 'expo-sqlite';
import { initialize, trainingDatabase } from '../src/features/session';
import { repository } from '../src/strength/model';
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
  await fireEvent.press(screen.getByText('Feminina'));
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
  expect(screen.getByRole('button', { name: 'Feminina', selected: true })).toBeVisible();
  await fireEvent.press(screen.getByText('Masculina'));
  expect(screen.getByRole('button', { name: 'Masculina', selected: true })).toBeVisible();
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
  expect(screen.getByRole('button', { name: 'Salvar ficha' })).toBeDisabled();
  expect(
    screen.getByText('Adicione pelo menos um exercício antes de salvar sua ficha.'),
  ).toBeVisible();
  await press('+ Adicionar exercício');
  await fireEvent.changeText(screen.getByLabelText('Buscar exercício'), 'supino reto');
  await press('Supino reto');
  expect(screen.getByText(/Alternativas para o mesmo grupo muscular/)).toHaveTextContent(
    /Supino com halteres/,
  );
  await fireEvent.press(screen.getByLabelText('Adicionar Supino reto'));
  await press('Pirâmide');
  await fireEvent.changeText(screen.getByLabelText('Descanso em segundos (opcional)'), '30');
  await fireEvent.changeText(screen.getByLabelText('Séries planejadas (opcional)'), '2');
  await fireEvent.changeText(screen.getByLabelText('Repetições planejadas (opcional)'), '10–12');
  await fireEvent.changeText(screen.getByLabelText('Séries mínimas (opcional)'), '1');
  await press('Salvar ficha');
  await press('Minha ficha');
  await press('Visualizar treino');
  const repo = repository(trainingDatabase(), 'demo-local');
  expect(repo.active()).toBeUndefined();
  expect(await screen.findByText(/2 séries · 10–12/)).toBeVisible();
  await press('Iniciar primeira série');
  await fireEvent.press(screen.getByLabelText('Início'));
  expect(screen.queryByText('Começar com Personal')).toBeNull();
  await fireEvent.press(screen.getByLabelText('Atividades'));
  expect(await screen.findByText('Próxima série')).toBeVisible();
  await press('Próxima série');
  expect(repo.active().entries[0].logs[0].done).toBe(true);
  expect(repo.active().entries[0].logs[0].reps).toBe('');
  expect(repo.active().restUntil).not.toBeNull();
  const deadline = repo.active().restUntil;
  const confirmation = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await press('Pausar');
  expect(repo.active().restUntil).toBe(deadline);
  expect(confirmation.mock.calls.at(-1)[0]).toBe('Pausar o treino?');
  await act(async () => {
    confirmation.mock.calls.at(-1)[2][1].onPress();
  });
  expect(repo.active().restUntil).toBeNull();
  await press('Retomar');
  const clock = jest.spyOn(Date, 'now').mockReturnValue(repo.active().lastCompletion.at + 400);
  await press('Próxima série');
  clock.mockRestore();
  await fireEvent.changeText(screen.getByLabelText('Carga utilizada (kg, opcional)'), '12,5');
  await press('Moderado');
  await press('Salvar carga e continuar');
  expect(repo.active().entries[0].loadRecord.value).toBe('12,5');
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await press('Finalizar treino');
  await act(async () => {
    alert.mock.calls.at(-1)[2][1].onPress();
  });
  expect(await screen.findByText('Treino concluído')).toBeVisible();
  expect(await screen.findByText('Parabéns por mais um dia na ativa!')).toBeVisible();
  expect(await screen.findByText('Ofensiva acesa · 1 dia')).toBeVisible();
  expect(await screen.findByLabelText(/Hoje, .* · Atividade registrada/)).toBeVisible();
  await press('7 dias');
  expect(await screen.findByText('faltam 6 dias até a meta')).toBeVisible();
  await press('Ver histórico');
  expect(await screen.findByText('Treinos finalizados')).toBeVisible();
  await press('Supino reto');
  expect(await screen.findByText('Maior carga por sessão (kg)')).toBeVisible();
  await fireEvent.press(screen.getByLabelText('Agenda'));
  await fireEvent.press(await screen.findByLabelText(/Ofensiva · 1 dia · ativa hoje/));
  expect(await screen.findByText('1/7 dias · 14%')).toBeVisible();
  expect(await screen.findByText('Maior sequência · 1 dia')).toBeVisible();
  await press('Mês');
  await fireEvent.press(screen.getByLabelText('Mês anterior'));
  await fireEvent.press(screen.getByLabelText('Próximo mês'));
  expect(await screen.findByLabelText(/Hoje, .* · Atividade registrada/)).toBeVisible();
  await press('Semana');
  await press('AMIGOS');
  expect(screen).toHavePathname('/ofensiva-amigos');
  expect(await screen.findByText('Ofensivas de amigos disponíveis na versão web.')).toBeVisible();
  await press('PESSOAL');
  await press('‹ Voltar');
  await press('Ver semana');
  expect(screen.queryByText('Planejar treino')).toBeNull();
  expect(screen.getByText('Ajustar agenda no Personal')).toBeVisible();
  await fireEvent.press(screen.getByLabelText('Início'));
  expect(await screen.findByText(/1 treino concluído · 190 XP/)).toBeVisible();
  await fireEvent.press(screen.getByLabelText('Abrir progressão'));
  await press('Revisão do treino');
  await press('Concluir revisão do treino');
  expect(await screen.findByText('200 XP')).toBeVisible();
  await press('Revisão semanal');
  await press('Concluir revisão semanal');
  expect(await screen.findByText('220 XP')).toBeVisible();
}, 60000);
