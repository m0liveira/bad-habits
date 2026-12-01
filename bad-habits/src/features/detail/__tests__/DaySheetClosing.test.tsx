import { fireEvent, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import type { StoreApi } from 'zustand';
import { createAppStore, type AppState } from '@/state/store';
import { makeHabit, makeLog, makeRevision } from '../../../../test/factories';
import { createFakeRepository } from '../../../../test/fakeRepository';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { DaySheet } from '../DaySheet';

// A Sheet that keeps its content mounted after `open` goes false, like the real one while it
// animates closed.
jest.mock('@/ui/Sheet', () => ({
  Sheet: (p: { title?: string; children: ReactNode }) => {
    const { View, Text } = jest.requireActual('react-native');
    return (
      <View testID="sheet">
        <Text>{p.title}</Text>
        {p.children}
      </View>
    );
  },
}));

const clock = { now: () => new Date(2026, 10, 26, 9, 0, 0) };

function setup(): StoreApi<AppState> {
  const repo = createFakeRepository();
  repo.createHabit(
    makeHabit({ id: 'read', createdOn: '2026-11-01' }),
    makeRevision({ habitId: 'read', effectiveFrom: '2026-11-01' }),
    null,
  );
  repo.addLog({ ...makeLog('2026-11-10', 6), habitId: 'read' });
  repo.addLog({ ...makeLog('2026-11-10', 9), habitId: 'read' });
  const store = createAppStore(repo, clock);
  store.getState().init();
  return store;
}

const values = (store: StoreApi<AppState>) =>
  store.getState().bundles.read.logs.map((l) => l.value);

describe('DaySheet while it animates closed', () => {
  async function open() {
    const store = setup();
    const onClose = jest.fn();
    const ui = (date: string | null) => (
      <DaySheet habitId="read" date={date} onClose={onClose} onDeleted={jest.fn()} />
    );
    const view = await renderWithProviders(ui('2026-11-10'), { store });
    return { store, view, ui, onClose };
  }

  it('shows the just-saved values, not an empty day', async () => {
    const { store, view, ui } = await open();
    await fireEvent.changeText(screen.getByDisplayValue('6'), '12');
    await fireEvent.press(screen.getByText('Update'));
    await view.rerender(ui(null));
    expect(values(store)).toEqual([12, 9]);
    expect(screen.queryByText('Nothing logged on this day yet.')).toBeNull();
    expect(screen.queryByText('Add entry')).toBeNull();
    expect(screen.getByDisplayValue('12')).toBeTruthy();
    expect(screen.getByDisplayValue('9')).toBeTruthy();
  });

  it('writes nothing from a press while it closes', async () => {
    const { store, view, ui } = await open();
    await fireEvent.changeText(screen.getByDisplayValue('6'), '12');
    await view.rerender(ui(null));
    await fireEvent.press(screen.getByText('Update'));
    await fireEvent.press(screen.getByLabelText('Delete entry 6 min, 1 of 2'));
    expect(values(store)).toEqual([6, 9]);
  });

  it('reopening the same day starts from the stored values', async () => {
    const { view, ui } = await open();
    await fireEvent.changeText(screen.getByDisplayValue('6'), '12');
    await fireEvent.press(screen.getByText('Update'));
    await view.rerender(ui(null));
    await view.rerender(ui('2026-11-10'));
    expect(screen.getByDisplayValue('12')).toBeTruthy();
    await fireEvent.changeText(screen.getByDisplayValue('12'), '13');
    await view.rerender(ui(null));
    await view.rerender(ui('2026-11-10'));
    expect(screen.queryByDisplayValue('13')).toBeNull();
    expect(screen.getByDisplayValue('12')).toBeTruthy();
  });
});
