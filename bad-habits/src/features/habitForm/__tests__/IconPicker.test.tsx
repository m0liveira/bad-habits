import { useState } from 'react';
import { fireEvent, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { HABIT_ICON_KEYS } from '@/domain/icons';
import { en } from '@/i18n/en';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { IconPicker, iconColumns } from '../IconPicker';

function Harness(p: { name: string; initial?: string; onChange?(icon: string): void }) {
  const [icon, setIcon] = useState(p.initial ?? 'unknown');
  return (
    <IconPicker
      name={p.name}
      value={icon}
      onChange={(next) => {
        setIcon(next);
        p.onChange?.(next);
      }}
    />
  );
}

const firstRow = () => screen.getByTestId('icon-first-row');
const labelsIn = (node: ReturnType<typeof firstRow>) =>
  within(node)
    .getAllByRole('radio')
    .map((r) => r.props.accessibilityLabel as string);
const radioNames = () =>
  screen.getAllByRole('radio').map((r) => r.props.accessibilityLabel as string);
const layout = (width: number) =>
  fireEvent(firstRow(), 'layout', { nativeEvent: { layout: { width, height: 44, x: 0, y: 0 } } });
const rowChildren = () => [
  ...within(firstRow()).queryAllByRole('radio'),
  ...within(firstRow()).queryAllByRole('button'),
];

describe('iconColumns', () => {
  it('fits tiles and gaps into the width, never below 3', () => {
    expect(iconColumns(332)).toBe(6);
    expect(iconColumns(300)).toBe(5);
    expect(iconColumns(40)).toBe(3);
  });
});

describe('IconPicker', () => {
  it('suggests icons from the name and expands to all', async () => {
    await renderWithProviders(<Harness name="Read" />);
    expect(radioNames()).toEqual([
      'Question mark',
      'Book',
      'Graduation cap',
      'Dumbbell',
      'Footprints',
    ]);
    const more = screen.getByRole('button', { name: 'More' });
    expect(more.props.accessibilityState.expanded).toBe(false);
    await fireEvent.press(more);
    expect(screen.getByRole('button', { name: 'More' }).props.accessibilityState.expanded).toBe(
      true,
    );
    const names = radioNames();
    for (const key of HABIT_ICON_KEYS) expect(names).toContain(en.icons[key]);
    expect(names).toHaveLength(HABIT_ICON_KEYS.length + 1);
  });

  it('the question mark is always the first tile', async () => {
    for (const initial of ['unknown', 'dog']) {
      const { unmount } = await renderWithProviders(<Harness name="Read" initial={initial} />);
      expect(radioNames()[0]).toBe('Question mark');
      expect(
        screen.getByRole('radio', { name: 'Question mark' }).props.accessibilityState.checked,
      ).toBe(initial === 'unknown');
      await fireEvent.press(screen.getByRole('button', { name: 'More' }));
      expect(radioNames()[0]).toBe('Question mark');
      await unmount();
    }
  });

  it('pressing it picks it', async () => {
    const onChange = jest.fn();
    await renderWithProviders(<Harness name="Read" initial="dog" onChange={onChange} />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Question mark' }));
    expect(onChange).toHaveBeenCalledWith('unknown');
    expect(
      screen.getByRole('radio', { name: 'Question mark' }).props.accessibilityState.checked,
    ).toBe(true);
  });

  it('closed is one line ending with More', async () => {
    await renderWithProviders(<Harness name="Read" />);
    await layout(332);
    const children = rowChildren();
    expect(children).toHaveLength(6);
    expect(children[children.length - 1].props.accessibilityLabel).toBe('More');
    expect(firstRow().props.style).toMatchObject({ flexDirection: 'row' });
    expect(firstRow().props.style.flexWrap).not.toBe('wrap');
  });

  it('stays one line at other widths, even when suggestions run out', async () => {
    await renderWithProviders(<Harness name="" />);
    for (const [width, count] of [
      [40, 3],
      [300, 5],
      [800, 14],
    ] as const) {
      await layout(width);
      expect(rowChildren()).toHaveLength(count);
      expect(rowChildren()[count - 1].props.accessibilityLabel).toBe('More');
    }
    // So wide that the suggestions are all used up: still unique tiles, one line.
    await layout(5000);
    const names = labelsIn(firstRow());
    expect(new Set(names).size).toBe(names.length);
    expect(names.length).toBeLessThanOrEqual(HABIT_ICON_KEYS.length + 1);
    expect(rowChildren()[rowChildren().length - 1].props.accessibilityLabel).toBe('More');
  });

  it('open keeps that line and lists the rest below, ending with the button that closes it', async () => {
    await renderWithProviders(<Harness name="Read" />);
    await layout(332);
    const before = labelsIn(firstRow());
    await fireEvent.press(screen.getByRole('button', { name: 'More' }));
    // The button's place on the first line goes to one more icon.
    expect(rowChildren()).toHaveLength(6);
    expect(labelsIn(firstRow()).slice(0, 5)).toEqual(before);
    expect(within(firstRow()).queryByRole('button')).toBeNull();
    const last = screen.getAllByTestId(/^icon-tile-/).at(-1)!;
    expect(last.props.accessibilityLabel).toBe('More');
    expect(last.props.accessibilityState.expanded).toBe(true);
    const all = radioNames();
    for (const key of HABIT_ICON_KEYS) {
      expect(all.filter((n) => n === en.icons[key])).toHaveLength(1);
    }
    expect(all.filter((n) => n === 'Question mark')).toHaveLength(1);
    expect(all).toHaveLength(HABIT_ICON_KEYS.length + 1);
    await fireEvent.press(last);
    expect(labelsIn(firstRow())).toEqual(before);
    expect(rowChildren()[5].props.accessibilityLabel).toBe('More');
  });

  it('fills every line from edge to edge with equal square tiles', async () => {
    await renderWithProviders(<Harness name="Read" />);
    await layout(332);
    await fireEvent.press(screen.getByRole('button', { name: 'More' }));
    const rows = screen.getAllByTestId(/^icon-(first-)?row/);
    expect(rows.length).toBe(Math.ceil((HABIT_ICON_KEYS.length + 2) / 6));
    for (const row of rows) {
      // A short last line is padded, so its tiles keep the size of the others.
      expect(row.children).toHaveLength(6);
    }
    const [tile] = screen.getAllByTestId(/^icon-tile-/);
    const style = StyleSheet.flatten(tile.props.style);
    expect(style.flex).toBe(1);
    expect(style.height).toBeCloseTo((332 - 5 * 8) / 6);
    expect(style.height).toBeGreaterThanOrEqual(48);
  });

  it('nothing moves while open', async () => {
    await renderWithProviders(<Harness name="Read" />);
    await layout(332);
    await fireEvent.press(screen.getByRole('button', { name: 'More' }));
    const before = radioNames();
    const last = before[before.length - 1];
    await fireEvent.press(screen.getByRole('radio', { name: last }));
    expect(radioNames()).toEqual(before);
    expect(screen.getByRole('radio', { name: last }).props.accessibilityState.checked).toBe(true);
  });

  it('a chosen icon outside the suggestions shows on the closed line', async () => {
    await renderWithProviders(<Harness name="Read" initial="dog" />);
    await layout(332);
    const names = labelsIn(firstRow());
    expect(names[0]).toBe('Question mark');
    expect(names).toContain('Dog');
    expect(rowChildren()).toHaveLength(6);
    expect(screen.getByRole('radio', { name: 'Dog' }).props.accessibilityState.checked).toBe(true);
  });

  it('shows the question mark as chosen when the value is not a known icon', async () => {
    await renderWithProviders(<Harness name="Read" initial="📚" />);
    expect(
      screen.getByRole('radio', { name: 'Question mark' }).props.accessibilityState.checked,
    ).toBe(true);
  });

  it('picks from the full grid', async () => {
    const onChange = jest.fn();
    await renderWithProviders(<Harness name="" onChange={onChange} />);
    await fireEvent.press(screen.getByRole('button', { name: 'More' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Flower' }));
    expect(onChange).toHaveBeenCalledWith('flower-2');
  });

  it('has no required mark', async () => {
    await renderWithProviders(<Harness name="" />);
    expect(screen.queryByLabelText('Icon, required')).toBeNull();
    expect(screen.getByLabelText('Icon')).toBeTruthy();
  });
});
