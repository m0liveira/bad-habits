import { fireEvent, screen } from '@testing-library/react-native';
import { getAck } from '@/state/acknowledgements';
import { createAppStore } from '@/state/store';
import { dailyLogs, makeHabit, makeRevision } from '../../../../test/factories';
import { createFakeRepository } from '../../../../test/fakeRepository';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { LevelUpSheet } from '../LevelUpSheet';

jest.mock('expo-router', () => ({ useIsFocused: () => true }));

const clock = { now: () => new Date(2026, 10, 20, 9, 0, 0) };

function leveledStore(habit: { measure?: 'count'; unit?: string } = {}) {
  const repo = createFakeRepository();
  repo.createHabit(
    makeHabit({ id: 'h', createdOn: '2026-11-05', ...habit }),
    makeRevision({ habitId: 'h', effectiveFrom: '2026-11-05', finalGoal: 30 }),
    null,
  );
  for (const l of dailyLogs('2026-11-05', '2026-11-19', 30, 'h')) repo.addLog(l);
  const store = createAppStore(repo, clock);
  store.getState().init();
  return store;
}

describe('LevelUpSheet', () => {
  it('shows the new level once and acknowledges it', async () => {
    const store = leveledStore();
    const view = await renderWithProviders(<LevelUpSheet habitId="h" />, { store });
    expect(screen.getByText('Level 2: 12 min a day')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Keep going' }));
    expect(getAck(store.getState(), 'h').levelUpsSeen).toBe(1);
    await view.rerender(<LevelUpSheet habitId="h" />);
    expect(screen.queryByRole('button', { name: 'Keep going' })).toBeNull();
  });

  it("names a count habit's unit in the title, the last step and every step label", async () => {
    const store = leveledStore({ measure: 'count', unit: 'pages' });
    await renderWithProviders(<LevelUpSheet habitId="h" />, { store });
    expect(screen.getByText('Level 2: 12 pages a day')).toBeTruthy();
    expect(screen.getByText('30 pages')).toBeTruthy();
    expect(screen.getByText('6')).toBeTruthy();
    expect(screen.getByLabelText('Level 1: 6 pages')).toBeTruthy();
  });
});
