import { beforeEach, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { FriendsFeed } from '../src/social/FriendsFeed.web';
import { GroupStream } from '../src/social/GroupStream.web';
import { community } from '../src/social/communityApi';
import { socialOwner } from '../src/social/identity';

jest.mock('../src/features/session', () => ({
  useSession: () => ({ account: { id: 'qa-a' }, online: true }),
  trainingDatabase: () => ({}),
}));
jest.mock('../src/features/demo', () => ({ demo: false }));
jest.mock('../src/social/communityApi', () => ({ community: jest.fn() }));
jest.mock('../src/social/Community.web', () => ({ Avatar: () => null, Pixels: () => null }));
jest.mock('../src/strength/model', () => ({ repository: () => ({ journeyData: () => ({history: []}) }) }));
jest.mock('../src/activity/repository', () => ({
  tracks: () => ({ history: () => [] }), timeline: () => [],
}));

const group = { owner: 'qa-a', group: 'g', refresh: 0, canModerate: false };
const feed = <FriendsFeed owner="qa-a" refresh={0} />;
const posts = ['one', 'two'].map(id => ({
  id, name: id, body: id, sport: 'Texto', at: '2026-12-28T00:00:00Z',
}));
beforeEach(() => {
  let seq = 0;
  Object.defineProperty(globalThis, 'crypto', { configurable: true, value: { randomUUID: () => 'teste-' + ++seq } });
  socialOwner();
  socialOwner('qa-a');
  community.mockReset().mockImplementation(async (_, action) => action === 'feed_list' ? posts : []);
});

test('a conversa e a publicação não trocam rascunhos entre si nem com outro grupo', async () => {
  await render(<GroupStream {...group}/>);
  await screen.findByText('Nenhuma mensagem.');
  await fireEvent.changeText(screen.getByLabelText('Texto'), 'Conversa');
  await fireEvent.press(screen.getByText('Feed'));
  await screen.findByText('Nenhuma publicação.');
  expect(screen.getByLabelText('Texto')).toHaveDisplayValue('');
  await fireEvent.changeText(screen.getByLabelText('Texto'), 'Publicação');
  await screen.rerender(<GroupStream {...group} group="outro" initialTab="feed"/>);
  await screen.findByText('Nenhuma publicação.');
  expect(screen.getByLabelText('Texto')).toHaveDisplayValue('');
  await screen.rerender(<GroupStream {...group} initialTab="feed"/>);
  await screen.findByText('Nenhuma publicação.');
  expect(screen.getByLabelText('Texto')).toHaveDisplayValue('Publicação');
  await fireEvent.press(screen.getByText('Chat'));
  await screen.findByText('Nenhuma mensagem.');
  expect(screen.getByLabelText('Texto')).toHaveDisplayValue('Conversa');
  await act(async () => { socialOwner(undefined); socialOwner('qa-a'); });
  expect(screen.getByLabelText('Texto')).toHaveDisplayValue('');
});

test('o feed recupera o rascunho após falha e só muda o identificador após edição', async () => {
  community.mockImplementation(async (_, action) => {
    if (action === 'feed_publish') throw Error('timeout');
    return [];
  });
  await render(feed);
  await fireEvent.changeText(screen.getByLabelText('Mensagem opcional'), 'Olá');
  await fireEvent.press(screen.getByText('Revisar publicação'));
  await fireEvent.press(screen.getByText('Confirmar publicação'));
  await screen.findByText(/Não foi possível confirmar/);
  await screen.unmount();
  await render(feed);
  expect(screen.getByLabelText('Mensagem opcional')).toHaveDisplayValue('Olá');
  await fireEvent.press(screen.getByText('Revisar publicação'));
  await fireEvent.press(screen.getByText('Confirmar publicação'));
  await fireEvent.press(screen.getByText('Voltar à edição'));
  await fireEvent.changeText(screen.getByLabelText('Mensagem opcional'), 'Oi');
  await fireEvent.press(screen.getByText('Revisar publicação'));
  await fireEvent.press(screen.getByText('Confirmar publicação'));
  const writes = community.mock.calls.filter(c => c[1] === 'feed_publish');
  expect(writes).toHaveLength(3);
  expect(writes[0][2]).toEqual(writes[1][2]);
  expect(writes[2][2].nonce).not.toEqual(writes[1][2].nonce);
});

test('comentário e resposta tardia continuam associados à publicação de origem', async () => {
  await render(feed);
  const buttons = await screen.findAllByText('Ver comentários');
  await fireEvent.press(buttons[0]);
  await fireEvent.changeText(screen.getByLabelText('Comentário'), 'Primeiro');
  let finish;
  community.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  await fireEvent.press(buttons[0]);
  await fireEvent.press(buttons[1]);
  await act(async () => finish([]));
  expect(screen.getByLabelText('Comentário')).toHaveDisplayValue('');
  await fireEvent.changeText(screen.getByLabelText('Comentário'), 'Segundo');
  await fireEvent.press(screen.getByText('Comentar'));
  expect(community).toHaveBeenCalledWith('qa-a', 'feed_comment', { post: 'two', body: 'Segundo', nonce: expect.any(String) });
  expect(screen.getByLabelText('Comentário')).toHaveDisplayValue('');
  await fireEvent.press(buttons[0]);
  expect(screen.getByLabelText('Comentário')).toHaveDisplayValue('Primeiro');
});
