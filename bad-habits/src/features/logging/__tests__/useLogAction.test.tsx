import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import i18next from 'i18next';
import { initI18n } from '@/i18n';
import type { Clock } from '@/lib/clock';
import { createAppStore, StoreProvider } from '@/state/store';
import { makeHabit, makeRevision } from '../../../../test/factories';
import { createFakeRepository } from '../../../../test/fakeRepository';
import { useLogAction } from '../useLogAction';

const clock: Clock = { now: () => new Date(2026, 10, 26, 9, 0, 0) };

describe('useLogAction.logCount', () => {
  it('logs nothing, and does not throw, for a habit that was deleted', async () => {
    initI18n();
    const repo = createFakeRepository();
    repo.createHabit(
      makeHabit({ id: 'pushups', measure: 'count', createdOn: '2026-11-26' }),
      makeRevision({ id: 'rev-pushups', habitId: 'pushups' }),
      null,
    );
    const addLog = jest.spyOn(repo, 'addLog');
    const store = createAppStore(repo, clock);
    store.getState().init();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <StoreProvider store={store}>
        <I18nextProvider i18n={i18next}>{children}</I18nextProvider>
      </StoreProvider>
    );
    const { result } = await renderHook(() => useLogAction('pushups'), { wrapper });
    await act(async () => store.getState().deleteHabit('pushups'));
    expect(store.getState().bundles.pushups).toBeUndefined();

    await act(async () => {
      expect(() => result.current.logCount(3)).not.toThrow();
    });
    expect(addLog).not.toHaveBeenCalled();
    expect(store.getState().bundles.pushups).toBeUndefined();
  });
});
