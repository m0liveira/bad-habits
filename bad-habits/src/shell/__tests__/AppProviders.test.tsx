import { useEffect, useState } from 'react';
import { StatusBar as NativeStatusBar } from 'react-native';
import { act, render } from '@testing-library/react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { systemClock } from '@/lib/clock';
import { createAppStore } from '@/state/store';
import { createFakeRepository } from '../../../test/fakeRepository';
import { AppProviders } from '../AppProviders';

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function loadedStore(theme: 'system' | 'light' | 'dark') {
  const repo = createFakeRepository();
  repo.setSetting('settings.theme', theme);
  const store = createAppStore(repo, systemClock);
  store.getState().init();
  return store;
}

type Entry = { barStyle?: { value: string } | null };
/**
 * The bar style React Native shows, merged as it does: the newest mounted `<StatusBar>` that sets
 * one, else the default style.
 */
function barStyle(): string {
  const rn = NativeStatusBar as unknown as {
    _propsStack: Entry[];
    _defaultProps: { barStyle: { value: string } };
  };
  const set = rn._propsStack.filter((e) => e.barStyle != null);
  return set.length > 0 ? set[set.length - 1].barStyle!.value : rn._defaultProps.barStyle.value;
}

/** Stands in for a screen with its own status bar (the year in review), shown on demand. */
const story = { show: () => {}, close: () => {} };
function Story() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    story.show = () => setShown(true);
    story.close = () => setShown(false);
  }, []);
  return shown ? <StatusBar style="light" /> : null;
}

async function mount(store: ReturnType<typeof loadedStore>) {
  // AppProviders' own SafeAreaProvider renders nothing until it has insets; an outer one hands
  // it some.
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <AppProviders store={store}>
        <Story />
      </AppProviders>
    </SafeAreaProvider>,
  );
}

describe('AppProviders status bar', () => {
  it("draws the status bar icons for the app's theme and follows a Theme change", async () => {
    const store = loadedStore('dark');
    await mount(store);
    expect(barStyle()).toBe('light-content');
    await act(() => store.getState().setSetting('theme', 'light'));
    expect(barStyle()).toBe('dark-content');
    await act(() => store.getState().setSetting('theme', 'dark'));
    expect(barStyle()).toBe('light-content');
  });

  it("a screen's own status bar wins while it shows; the theme's comes back after", async () => {
    await mount(loadedStore('light'));
    expect(barStyle()).toBe('dark-content');
    await act(async () => story.show());
    expect(barStyle()).toBe('light-content');
    await act(async () => story.close());
    expect(barStyle()).toBe('dark-content');
  });
});
