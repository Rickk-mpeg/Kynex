import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { DuoManager, Friends } from '../src/social/Friends.web';
import { request } from '../src/social/client.web';
import { community } from '../src/social/communityApi';

let mockOwner = 'qa-a', mockOnline = true;
jest.mock('expo-router', () => ({
  useFocusEffect: (cb) => require('react').useEffect(cb, [cb]),
  useRouter: () => ({ push: jest.fn() }),
}));
jest.mock('../src/features/session', () => ({
  useSession: () => ({ account: { id: mockOwner }, online: mockOnline }),
}));
jest.mock('../src/features/demo', () => ({ demo: false }));
jest.mock('../src/features/cloudSession', () => ({ useCloud: () => ({ enabled: true }) }));
jest.mock('../src/social/identity', () => ({ accountScope: () => mockOwner }));
jest.mock('../src/social/client.web', () => ({ request: jest.fn() }));
jest.mock('../src/social/Community.web', () => ({ Avatar: () => null }));
jest.mock('../src/social/communityApi', () => ({ community: jest.fn() }));
jest.mock('../src/data/remote', () => ({
  configured: true,
  remote: () => ({
    channel: () => ({ on: () => ({ subscribe: () => ({}) }) }),
    removeChannel: jest.fn(),
  }),
}));

const pair = { id: 'p', name: 'Sol', duo: true, status: 'accepted', days: 2, mine: true, theirs: null };
const details = { p: { mineProtected: false, theirsProtected: false, canNudge: true, muted: false } };
const originalDocument = globalThis.document;

beforeEach(() => {
  mockOwner = 'qa-a';
  mockOnline = true;
  if (!originalDocument) globalThis.document = { addEventListener() {}, removeEventListener() {} };
  request.mockReset().mockResolvedValue({ friends: [pair] });
  community.mockReset().mockResolvedValue(details);
});
afterEach(() => {
  if (!originalDocument) delete globalThis.document;
});

test('as ações de convite usam a amizade aceita e aguardam resposta', async () => {
  const available = { ...pair, duo: false, asked: null };
  request.mockResolvedValueOnce({ friends: [available] })
    .mockResolvedValueOnce({ friends: [{ ...available, asked: 'sent' }] });
  await render(<DuoManager />);
  await fireEvent.press(await screen.findByLabelText('Convidar para dupla · Sol'));
  expect(request).toHaveBeenLastCalledWith('propose', 'p');
  expect(await screen.findByText('Convite enviado.')).toBeVisible();
  expect(screen.queryByLabelText('Convidar para dupla · Sol')).toBeNull();
  expect(screen.getByLabelText('Cancelar convite · Sol')).toBeVisible();
});

test('toque recusado no servidor não exibe confirmação e não repete automaticamente', async () => {
  community.mockResolvedValueOnce(details).mockRejectedValueOnce(Error('unavailable'));
  await render(<DuoManager />);
  await fireEvent.press(await screen.findByLabelText('Dar toque · Sol'));
  expect(community).toHaveBeenCalledWith('qa-a', 'nudge', { pair: 'p' });
  expect(await screen.findByText(/Atualize antes/)).toBeVisible();
  expect(screen.queryByText(/Toque enviado/)).toBeNull();
  expect(community).toHaveBeenCalledTimes(2);
});

test('resumo offline aguarda reconexão e descarta respostas da conta anterior', async () => {
  mockOnline = false;
  const view = await render(<Friends />);
  expect(screen.getByText(/Sem conexão/)).toBeVisible();
  expect(request).not.toHaveBeenCalled();
  let finish;
  request.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  mockOnline = true;
  await view.rerender(<Friends />);
  mockOwner = 'qa-b';
  request.mockResolvedValueOnce({ friends: [] });
  await view.rerender(<Friends />);
  await act(async () => finish({ friends: [pair] }));
  expect(await screen.findByText('Nenhuma dupla ativa.')).toBeVisible();
  expect(screen.queryByText(/Sol/)).toBeNull();
  expect(community).not.toHaveBeenCalled();
});
