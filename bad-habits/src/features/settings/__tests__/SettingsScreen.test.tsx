import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { palettes } from '@/theme/tokens';
import { createAppStore } from '@/state/store';
import { makeHabit, makeRevision } from '../../../../test/factories';
import { createFakeRepository } from '../../../../test/fakeRepository';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { SettingsScreen } from '../SettingsScreen';

const clock = { now: () => new Date(2026, 10, 26, 9, 0, 0) };

function storeWithHabit() {
  const repo = createFakeRepository();
  repo.createHabit(
    makeHabit({ id: 'read', createdOn: '2026-11-26', weekStart: 1 }),
    makeRevision({ habitId: 'read' }),
    null,
  );
  const store = createAppStore(repo, clock);
  store.getState().init();
  return store;
}

describe('SettingsScreen', () => {
  it('choosing Dark writes the setting and recolors text', async () => {
    const store = storeWithHabit();
    await renderWithProviders(<SettingsScreen />, { store });
    await fireEvent.press(screen.getByRole('radio', { name: 'Dark' }));
    expect(store.getState().settings.theme).toBe('dark');
    const style = StyleSheet.flatten(screen.getByText('Settings').props.style);
    expect(style.color).toBe(palettes.dark.ink);
  });

  it('choosing Sunday changes the setting but not existing habits', async () => {
    const store = storeWithHabit();
    await renderWithProviders(<SettingsScreen />, { store });
    await fireEvent.press(screen.getByRole('radio', { name: 'Sunday' }));
    expect(store.getState().settings.weekStart).toBe(0);
    expect(store.getState().bundles.read!.habit.weekStart).toBe(1);
    expect(screen.getByText('Applies to new habits.')).toBeTruthy();
  });

  it('choosing a currency writes it', async () => {
    const store = storeWithHabit();
    await renderWithProviders(<SettingsScreen />, { store });
    await fireEvent.press(screen.getByRole('radio', { name: '$ USD' }));
    expect(store.getState().settings.currency).toBe('USD');
  });

  it('toggling the evening check off hides the time field', async () => {
    const store = storeWithHabit();
    await renderWithProviders(<SettingsScreen />, { store });
    expect(screen.getByLabelText('Evening check time')).toBeTruthy();
    await fireEvent(screen.getByLabelText('Evening check'), 'valueChange', false);
    expect(store.getState().settings.eveningCheck.enabled).toBe(false);
    expect(screen.queryByLabelText('Evening check time')).toBeNull();
  });

  it('saves a valid time on blur and rejects an invalid one kindly', async () => {
    const store = storeWithHabit();
    await renderWithProviders(<SettingsScreen />, { store });
    const field = screen.getByLabelText('Evening check time');
    await fireEvent.changeText(field, '20:15');
    await fireEvent(field, 'blur');
    expect(store.getState().settings.eveningCheck.time).toBe('20:15');
    await fireEvent.changeText(field, '99:99');
    await fireEvent(field, 'blur');
    expect(store.getState().settings.eveningCheck.time).toBe('20:15');
    expect(screen.getByText('Pick a time like 21:00.')).toBeTruthy();
  });
});
