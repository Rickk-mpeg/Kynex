import { beforeEach, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Groups } from '../src/social/Groups.web';
import { community } from '../src/social/communityApi';

let mockOwner = 'qa-a', mockOnline = true;
jest.mock('../src/features/session', () => ({
  useSession: () => ({ account: { id: mockOwner }, online: mockOnline }),
}));
jest.mock('../src/features/demo', () => ({ demo: false }));
jest.mock('../src/social/identity', () => ({ accountScope: () => mockOwner }));
jest.mock('../src/social/communityApi', () => ({ community: jest.fn() }));
jest.mock('../src/social/Community.web', () => ({ Avatar: () => null }));
jest.mock('../src/social/GroupStream.web', () => ({ GroupStream: () => null }));
jest.mock('../src/social/GroupEvents.web', () => ({ GroupEvents: () => null }));

const group = { id: 'g', name: 'Clube privado', role: 'owner', unread: 0, muted: false, description: '' };
const detail = { ...group, members: [{ id: 'a', username: 'alfa', role: 'owner', me: true },
  { id: 'b', username: 'beta', role: 'member', me: false }], sent: [], limit: 20 };

beforeEach(() => {
  mockOnline = true;
  mockOwner = 'qa-a';
  community.mockReset().mockImplementation(async (_owner, action) =>
    action === 'group_detail' ? detail : { groups: [group], invites: [] });
});

test('permissões de membros são exibidas e transferência requer confirmação', async () => {
  await render(<Groups owner="qa-a" refresh={0} />);
  await fireEvent.press(await screen.findByText('Abrir grupo · Clube privado'));
  expect(await screen.findByText('Transferir propriedade para @beta')).toBeVisible();
  await fireEvent.press(screen.getByText('Transferir propriedade para @beta'));
  expect(screen.getByText('Transferir propriedade?')).toBeVisible();
  expect(community).not.toHaveBeenCalledWith('qa-a', 'group_transfer', expect.anything());
  await fireEvent.press(screen.getByText('Confirmar'));
  expect(community).toHaveBeenCalledWith('qa-a', 'group_transfer', { group: 'g', member: 'b' });
  expect(await screen.findByText('Propriedade transferida.')).toBeVisible();
});

test('membro comum não recebe controles administrativos', async () => {
  community.mockImplementation(async (_owner, action) =>
    action === 'group_detail' ? { ...detail, role: 'member' } : { groups: [{...group, role: 'member'}], invites: [] });
  await render(<Groups owner="qa-a" refresh={0} />);
  await fireEvent.press(await screen.findByText('Abrir grupo · Clube privado'));
  expect(await screen.findByText('Sair do grupo')).toBeVisible();
  expect(screen.queryByText('Editar informações')).toBeNull();
  expect(screen.queryByText('Remover @beta')).toBeNull();
  expect(screen.queryByText('Excluir grupo')).toBeNull();
});

test('convite precisa de consentimento e não confirma sucesso se a API rejeitar', async () => {
  community.mockImplementation(async (_owner, action) => {
    if (action === 'group_accept') throw Error('unavailable');
    return { groups: [], invites: [{ id: 'i', name: 'Piloto', expires: '2027-01-09T00:00:00Z', username: 'alfa' }] };
  });
  await render(<Groups owner="qa-a" refresh={0} />);
  await fireEvent.press(await screen.findByText('Aceitar convite · Piloto'));
  expect(screen.getByText('Participar de Piloto?')).toBeVisible();
  expect(community).not.toHaveBeenCalledWith('qa-a', 'group_accept', expect.anything());
  await fireEvent.press(screen.getByText('Confirmar'));
  expect(await screen.findByText(/O servidor não confirmou/)).toBeVisible();
  expect(screen.queryByText('Convite aceito.')).toBeNull();
});

test('respostas da conta anterior não reaparecem após troca e offline não consulta o servidor', async () => {
  mockOnline = false;
  const view = await render(<Groups owner="qa-a" refresh={0}/>);
  expect(screen.getByText(/Sem conexão/)).toBeVisible();
  expect(community).not.toHaveBeenCalled();
  let finish;
  community.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  mockOnline = true;
  await view.rerender(<Groups owner="qa-a" refresh={0}/>);
  await screen.findByText('Atualizando grupos…');
  mockOwner = 'qa-b';
  community.mockResolvedValueOnce({ groups: [], invites: [] });
  await view.rerender(<Groups owner="qa-b" refresh={0}/>);
  await act(async () => finish({ groups: [group], invites: [] }));
  expect(await screen.findByText(/Nenhum grupo/)).toBeVisible();
  expect(screen.queryByText('Clube privado')).toBeNull();
});
