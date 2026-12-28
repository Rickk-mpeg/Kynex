import { beforeEach, expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { GroupStream } from '../src/social/GroupStream.web';
import { community } from '../src/social/communityApi';

jest.mock('../src/features/session', () => ({
  useSession: () => ({ account: { id: 'qa-a' }, online: true }),
  trainingDatabase: () => ({}),
}));
jest.mock('../src/features/demo', () => ({ demo: false }));
jest.mock('../src/social/identity', () => ({ accountScope: () => 'qa-a' }));
jest.mock('../src/social/communityApi', () => ({ community: jest.fn() }));
jest.mock('../src/social/Community.web', () => ({ Avatar: () => null, Pixels: () => null }));
jest.mock('../src/strength/model', () => ({ repository: () => ({ journeyData: () => ({history: []}) }) }));
jest.mock('../src/activity/repository', () => ({
  tracks: () => ({ history: () => [] }),
  timeline: () => [{ id: 'local-only', type: 'Caminhada', ended: 0, valid: true, privateData: 'not_shared' }],
}));

const nonce = '77777777-4444-4444-8444-111111111111';
const message = { id: 10, body: 'Mensagem fictícia', at: '2027-01-01T12:00:00Z', username: 'beta', mine: false, photo: true };
const props = { owner: 'qa-a', group: 'g', refresh: 0, canModerate: false };
beforeEach(() => {
  Object.defineProperty(globalThis, 'crypto', { configurable: true, value: { randomUUID: () => nonce } });
  community.mockReset().mockImplementation(async (_owner, action) => action === 'content_chat' ? [message] : action === 'content_feed' ? [] : {ok:true});
});

test('mensagem é enviada somente após prévia; falha mantém rascunho e nonce', async () => {
  community.mockImplementation(async (_owner, action) => {
    if (action === 'content_chat') return [];
    if (action === 'content_send') throw Error('timeout');
    return {ok:true};
  });
  await render(<GroupStream {...props}/>);
  await screen.findByText('Nenhuma mensagem.');
  await fireEvent.changeText(screen.getByLabelText('Texto'), 'Olá grupo');
  await fireEvent.press(screen.getByText('Revisar antes de enviar'));
  expect(screen.getByText(/Prévia · público/)).toBeVisible();
  expect(community).not.toHaveBeenCalledWith('qa-a', 'content_send', expect.anything());
  await fireEvent.press(screen.getByText('Enviar agora'));
  expect(await screen.findByText(/Não foi possível confirmar/)).toBeVisible();
  expect(screen.queryByText('Mensagem enviada.')).toBeNull();
  expect(screen.getByLabelText('Texto')).toHaveDisplayValue('Olá grupo');
  await fireEvent.press(screen.getByText('Enviar agora'));
  const sends = community.mock.calls.filter(c => c[1] === 'content_send');
  expect(sends.length).toBe(2);
  expect(sends[0][2]).toEqual({ group: 'g', body: 'Olá grupo', nonce });
  expect(sends[1][2]).toEqual(sends[0][2]);
});

test('atividade exige seleção e prévia; envia apenas modalidade ao grupo selecionado', async () => {
  await render(<GroupStream {...props}/>);
  await screen.findByText('Mensagem fictícia');
  await fireEvent.press(screen.getByText('Feed'));
  await screen.findByText('Nenhuma publicação.');
  await fireEvent.press(screen.getByText(/Caminhada ·/));
  await fireEvent.press(screen.getByText('Revisar antes de enviar'));
  expect(screen.getByText('Caminhada')).toBeVisible();
  expect(community).not.toHaveBeenCalledWith('qa-a', 'content_post', expect.anything());
  await fireEvent.press(screen.getByText('Publicar agora'));
  expect(community).toHaveBeenCalledWith('qa-a', 'content_post', { group: 'g', body: '', nonce, activity: 'Caminhada' });
  expect(await screen.findByText('Publicação compartilhada.')).toBeVisible();
});

test('foto não é buscada automaticamente e membro não pode remover mensagem alheia', async () => {
  await render(<GroupStream {...props}/>);
  expect(await screen.findByText('Ver foto')).toBeVisible();
  expect(screen.queryByText('Remover mensagem')).toBeNull();
  expect(community).not.toHaveBeenCalledWith('qa-a', 'content_photo', expect.anything());
  await fireEvent.press(screen.getByText('Ver foto'));
  expect(community).toHaveBeenCalledWith('qa-a', 'content_photo', { group: 'g', id: 10 });
});
