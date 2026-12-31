import { beforeEach, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { AccountTools } from '../src/features/AccountTools';
import { requestEmailChange } from '../src/data/emailChange';
import { revokeOtherSessions } from '../src/data/deviceSessions';

jest.mock('../src/features/session', () => ({
  renameProfile: jest.fn(),
  useSession: () => ({ account: { id: 'qa-a', profile: { display_name: 'QA' } }, methods: { email: true } }),
}));
jest.mock('../src/data/emailChange', () => ({
  ...jest.requireActual('../src/data/emailChange'),
  requestEmailChange: jest.fn(),
}));
jest.mock('../src/data/remote', () => ({ isolatedAuth: jest.fn(), remote: () => ({ auth: {} }) }));
jest.mock('../src/data/deviceSessions', () => ({ revokeOtherSessions: jest.fn() }));

beforeEach(() => {
  requestEmailChange.mockReset().mockResolvedValue(undefined);
  revokeOtherSessions.mockReset().mockResolvedValue(undefined);
});
test('end other sessions requires confirmation and reports only confirmed result', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  try {
    await render(<AccountTools owner="qa-a" disabled={false} />);
    await fireEvent.press(screen.getByText('Encerrar outras sessões'));
    expect(revokeOtherSessions).not.toHaveBeenCalled();
    expect(alert.mock.calls[0][0]).toBe('Encerrar outras sessões?');
    await act(async () => { await alert.mock.calls[0][2][1].onPress(); });
    expect(revokeOtherSessions).toHaveBeenCalledWith({}, 'qa-a');
    expect(alert).toHaveBeenCalledWith('Solicitação concluída', expect.stringContaining('até expirar'));
  } finally { alert.mockRestore(); }
});
test('disabled account cannot request revocation', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  try {
    await render(<AccountTools owner="qa-a" disabled />);
    expect(screen.getByRole('button', { name: 'Encerrar outras sessões' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Encerrar outras sessões' }));
    expect(alert).not.toHaveBeenCalled();
    expect(revokeOtherSessions).not.toHaveBeenCalled();
  } finally { alert.mockRestore(); }
});
test('alteração de e-mail exige senha, limpa campos e informa a confirmação pendente', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  try {
    await render(<AccountTools owner="qa-a" disabled={false} />);
    await fireEvent.press(screen.getByText('Alterar e-mail'));
    const send = () => screen.getByRole('button', { name: 'Solicitar alteração' });
    expect(send()).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Novo e-mail'), 'new@example.com');
    expect(send()).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Senha atual'), 'synthetic');
    await fireEvent.press(send());
    expect(requestEmailChange).toHaveBeenCalledWith({}, expect.any(Function), 'qa-a', 'synthetic', 'new@example.com', 'kynex://auth');
    expect(alert).toHaveBeenCalledWith('Confirme a troca de e-mail', expect.any(String));
    await fireEvent.press(screen.getByText('Alterar e-mail'));
    expect(screen.getByLabelText('Senha atual').props.value).toBe('');
    expect(screen.getByLabelText('Novo e-mail').props.value).toBe('');
    await fireEvent.press(screen.getByText('Cancelar'));
    expect(requestEmailChange).toHaveBeenCalledTimes(1);
  } finally { alert.mockRestore(); }
});
test('sem conexão, troca de e-mail não abre o formulário', async () => {
  await render(<AccountTools owner="qa-a" disabled />);
  await fireEvent.press(screen.getByText('Alterar e-mail'));
  expect(screen.queryByLabelText('Senha atual')).toBeNull();
  expect(requestEmailChange).not.toHaveBeenCalled();
});
