import * as Notifications from 'expo-notifications';
import { fireEvent, screen } from '@testing-library/react-native';
import { installFakePhone } from '../../../test/fakePhone';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { NotificationDiagnostics } from '../NotificationDiagnostics';

it('the 60 s test survives Apply the app schedule', async () => {
  const phone = installFakePhone();
  await renderWithProviders(<NotificationDiagnostics />);
  await fireEvent.press(screen.getByRole('button', { name: 'Run notification check' }));
  // The steps are listed in the order they ran.
  const steps = (
    await screen.findAllByText(/^(Apply the app schedule|Schedule one in 60 s): /)
  ).map((line) => String(line.props.children));
  expect(steps[0]).toContain('Apply the app schedule');
  expect(steps[1]).toBe('Schedule one in 60 s: scheduled');
  const titles = [...phone.values()].map((r) => (r.content as { title: string }).title);
  expect(titles).toContain('Test: 60 s');
});

describe('Delete all scheduled notifications', () => {
  const press = () =>
    fireEvent.press(screen.getByRole('button', { name: 'Delete all scheduled notifications' }));

  it('removes everything, the stale and the planned, and lists what it found', async () => {
    const phone = installFakePhone();
    phone.set('old-build-id', { trigger: { type: 'daily' }, content: { title: 'Old test' } });
    phone.set('reminder-1', { trigger: { type: 'daily' }, content: { title: 'Read' } });
    await renderWithProviders(<NotificationDiagnostics />);
    await press();
    const line = await screen.findByText(/^Delete all scheduled: 2 found, 0 left/);
    expect(String(line.props.children)).toContain('old-build-id: Old test');
    expect(phone.size).toBe(0);
  });

  it('clears a phone it cannot list', async () => {
    const phone = installFakePhone();
    phone.set('old-build-id', { trigger: { type: 'daily' }, content: { title: 'Old test' } });
    jest
      .mocked(Notifications.getAllScheduledNotificationsAsync)
      .mockRejectedValueOnce(new Error('no access'));
    await renderWithProviders(<NotificationDiagnostics />);
    await press();
    await screen.findByText(/^Delete all scheduled: unknown number found, 0 left/);
    expect(phone.size).toBe(0);
  });

  it('says so when a deletion fails, and can be pressed again', async () => {
    const phone = installFakePhone();
    phone.set('old-build-id', { trigger: { type: 'daily' }, content: { title: 'Old test' } });
    jest
      .mocked(Notifications.cancelAllScheduledNotificationsAsync)
      .mockRejectedValueOnce(new Error('refused'));
    await renderWithProviders(<NotificationDiagnostics />);
    await press();
    await screen.findByText(/^Delete all scheduled: FAILED, .*refused/);
    await press();
    await screen.findByText(/^Delete all scheduled: 0 found, 0 left/);
    expect(phone.size).toBe(0);
  });
});
