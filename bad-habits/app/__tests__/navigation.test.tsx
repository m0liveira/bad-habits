import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { AppProviders } from '@/shell/AppProviders';
import { AppStack } from '@/shell/AppStack';
import { initI18n } from '@/i18n';
import type { Clock } from '@/lib/clock';
import { createAppStore } from '@/state/store';
import { createFakeRepository } from '../../test/fakeRepository';
import CompletedScreen from '../(tabs)/completed';
import TabsLayout from '../(tabs)/_layout';
import HomeScreen from '../(tabs)/index';
import SettingsScreen from '../(tabs)/settings';
import CreateHabitScreen from '../habit/new';
import HabitDetailScreen from '../habit/[id]/index';
import EditHabitScreen from '../habit/[id]/edit';
import FinishHabitScreen from '../habit/[id]/finish';

const clock: Clock = { now: () => new Date(2026, 10, 26, 9, 0, 0) };

function renderApp() {
  initI18n();
  const store = createAppStore(createFakeRepository(), clock);
  store.getState().init();
  const Root = () => (
    <AppProviders store={store}>
      <AppStack />
    </AppProviders>
  );
  return renderRouter({
    _layout: Root,
    '(tabs)/_layout': TabsLayout,
    '(tabs)/index': HomeScreen,
    '(tabs)/completed': CompletedScreen,
    '(tabs)/settings': SettingsScreen,
    'habit/new': CreateHabitScreen,
    'habit/[id]/index': HabitDetailScreen,
    'habit/[id]/edit': EditHabitScreen,
    'habit/[id]/finish': FinishHabitScreen,
  });
}

describe('app navigation', () => {
  it('shows the three tabs on the initial route', async () => {
    await renderApp();
    expect(screen.getByText('Habits')).toBeTruthy();
    expect(screen.getByText('Completed')).toBeTruthy();
    expect(screen.getByText('Settings')).toBeTruthy();
    expect(screen).toHavePathname('/');
  });

  it('switches to the Completed tab', async () => {
    await renderApp();
    await fireEvent.press(screen.getByText('Completed'));
    expect(screen).toHavePathname('/completed');
  });

  it('opens the create screen as a modal route', async () => {
    await renderApp();
    await act(async () => router.push('/habit/new'));
    expect(screen).toHavePathname('/habit/new');
    expect(screen.getByText('New habit')).toBeTruthy();
  });
});
