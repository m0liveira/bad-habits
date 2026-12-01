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
