import { beforeEach, expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { AccountTools } from '../src/features/AccountTools';
import { revokeOtherSessions } from '../src/data/deviceSessions';

jest.mock('../src/features/session', () => ({
  renameProfile: jest.fn(),
  useSession: () => ({ account: { id: 'qa-a', profile: { display_name: 'QA' } }, methods: { email: true } }),
}));
jest.mock('../src/data/remote', () => ({ remote: () => ({ auth: {} }) }));
jest.mock('../src/data/deviceSessions', () => ({ revokeOtherSessions: jest.fn() }));

beforeEach(() => {
  revokeOtherSessions.mockReset().mockResolvedValue(undefined);
});
test('end other sessions requires confirmation and reports only confirmed result', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  try {
    await render(<AccountTools owner="qa-a" disabled={false} />);
    await fireEvent.press(screen.getByText('Encerrar outras sessões'));
    expect(revokeOtherSessions).not.toHaveBeenCalled();
    expect(alert.mock.calls[0][0]).toBe('Encerrar outras sessões?');
    await alert.mock.calls[0][2][1].onPress();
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
