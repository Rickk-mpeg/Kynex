import { beforeEach, expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import Notifications from '../app/notificacoes';
import { Groups } from '../src/social/Groups.web';
import { community } from '../src/social/communityApi';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useFocusEffect: cb => require('react').useEffect(cb, [cb]),
  useRouter: () => ({ push: mockPush }),
}));
jest.mock('../src/features/session', () => ({
  useSession: () => ({ account: { id: 'qa' }, online: true }),
}));
jest.mock('../src/features/demo', () => ({ demo: false }));
jest.mock('../src/social/identity', () => ({ accountScope: () => 'qa' }));
jest.mock('../src/social/communityApi', () => ({ community: jest.fn() }));
jest.mock('../src/social/Community.web', () => ({ Avatar: () => null }));
jest.mock('../src/social/GroupStream.web', () => ({ GroupStream: () => null }));
jest.mock('../src/data/remote', () => ({
  configured: true,
  remote: () => ({
    channel: () => ({ on: () => ({ subscribe: () => ({}) }) }),
    removeChannel: jest.fn(),
  }),
}));

const target = { grupo: 'g', area: 'agenda', evento: 'e' };
const base = { id: 'g', name: 'Privado', role: 'member', unread: 0, description: '', muted: false };
const at = '2026-12-28T13:00:00Z';

beforeEach(() => {
  mockPush.mockReset();
  community.mockReset().mockImplementation(async (_owner, action) => {
    if (action === 'notifications') return [
      { id: 12, at, kind: 'group_event', read: false },
      { id: 11, at, kind: 'message', read: true, pair: 'p' },
    ];
    if (action === 'destination') return target;
    if (action === 'group_list') return { groups: [base], invites: [] };
    if (action === 'group_detail') return { ...base, members: [], sent: [], limit: 20 };
    if (action === 'event_focus') return [
      { id: 'e', starts: at, canceled: true, title: 'Encontro', description: '', zone: 'UTC' },
    ];
    return {};
  });
});

test('abre a conversa e resolve o destino do aviso de evento após registrar a leitura', async () => {
  await render(<Notifications />);
  await fireEvent.press(await screen.findByText('Mensagem privada'));
  expect(mockPush).toHaveBeenCalledWith({ pathname:'/social', params:{ aba:'Chats', conversa:'p' } });
  await fireEvent.press(screen.getByText('Evento do grupo'));
  expect(community).toHaveBeenCalledWith('qa', 'read', { id:12 });
  expect(community).toHaveBeenCalledWith('qa', 'destination', { id:12 });
  expect(mockPush).toHaveBeenLastCalledWith({ pathname:'/social', params:{ aba:'Grupos', ...target } });
});

test('grupo do link é revalidado e o evento some quando o acesso termina', async () => {
  const ui = await render(<Groups owner="qa" initialGroup="g" event="e" refresh={0}/>);
  expect(await screen.findByText('Encontro · Cancelado')).toBeVisible();
  expect(community).toHaveBeenCalledWith('qa', 'event_focus', { group:'g', id:'e' });
  // Revocation returns an empty group list; private event/detail RPCs deny access.
  community.mockImplementation(async (_owner, action) => {
    if (action === 'group_list') return { groups: [], invites: [] };
    throw new Error('unavailable');
  });
  await ui.rerender(<Groups owner="qa" initialGroup="g" event="e" refresh={1}/>);
  expect(await screen.findByText('O grupo está indisponível para esta conta.')).toBeVisible();
  expect(screen.queryByText('Encontro · Cancelado')).toBeNull();
  expect(screen.queryByText('Privado')).toBeNull();
});
