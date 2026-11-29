import { StyleSheet } from 'react-native';
import { screen } from '@testing-library/react-native';
import { evaluate } from '@/domain/engine';
import { makeHabit, makeRevision } from '../../../../test/factories';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { Staircase } from '../Staircase';

function moneyState() {
  const habit = makeHabit({ createdOn: '2026-11-20', measure: 'money' });
  return evaluate({
    habit,
    revisions: [makeRevision({ effectiveFrom: '2026-11-20', finalGoal: 100000 })],
    logs: [],
    decisions: [],
    today: '2026-11-26',
  });
}

describe('Staircase layout', () => {
  it('keeps every bar on one floor, whatever height its label takes', async () => {
    await renderWithProviders(<Staircase state={moneyState()} currency="EUR" unit={null} />);
    const floors = screen
      .getAllByTestId(/^step-floor-/, { includeHiddenElements: true })
      .map((v) => StyleSheet.flatten(v.props.style).height);
    expect(floors.length).toBeGreaterThan(1);
    expect(new Set(floors).size).toBe(1);
  });

  it('never cuts a value short to one line', async () => {
    await renderWithProviders(<Staircase state={moneyState()} currency="EUR" unit={null} />);
    for (const text of screen.getAllByText(/€/, { includeHiddenElements: true })) {
      expect(text.props.numberOfLines).toBeUndefined();
    }
  });
});
