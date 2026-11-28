import type { BottomTabBarProps } from 'expo-router/build/layouts/Tabs';
import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { FloatingTabBar } from '../FloatingTabBar';

const names = ['index', 'completed', 'settings'];
const titles = ['Today', 'Completed', 'Settings'];

function setup() {
  const navigateToTab = jest.fn();
  const emitter = { emit: jest.fn(() => ({ defaultPrevented: false })) };
  const routes = names.map((name) => ({ key: `${name}-k`, name }));
  const descriptors = Object.fromEntries(
    routes.map((r, i) => [r.key, { options: { title: titles[i], tabBarIcon: () => null } }]),
  );
  const props = { state: { index: 0, routes }, descriptors, emitter, navigateToTab };
  return { navigateToTab, props: props as unknown as BottomTabBarProps };
}

describe('FloatingTabBar', () => {
  it('shows Today, Completed and Settings with the current tab selected', async () => {
    const { navigateToTab, props } = setup();
    await renderWithProviders(<FloatingTabBar {...props} />);
    expect(screen.getByRole('tab', { name: 'Today' }).props.accessibilityState.selected).toBe(true);
    expect(screen.getByRole('tab', { name: 'Completed' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('tab', { name: 'Settings' }));
    expect(navigateToTab).toHaveBeenCalledWith('settings-k');
  });
});
