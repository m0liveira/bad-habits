import { useState } from 'react';
import { fireEvent, screen } from '@testing-library/react-native';
import { HABIT_ICON_KEYS } from '@/domain/icons';
import { en } from '@/i18n/en';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { IconPicker } from '../IconPicker';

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

const radioNames = () =>
  screen.getAllByRole('radio').map((r) => r.props.accessibilityLabel as string);

describe('IconPicker', () => {
  it('suggests icons from the name and expands to all', async () => {
    await renderWithProviders(<Harness name="Read" />);
    // "No icon yet" leads while nothing is picked, then the suggestions.
    expect(radioNames()).toEqual([
      'No icon yet',
      'Book',
      'Graduation cap',
      'Dumbbell',
      'Footprints',
      'Water drop',
      'Piggy bank',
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

  it('shows the "no icon" tile selected until one is picked', async () => {
    const onChange = jest.fn();
    await renderWithProviders(<Harness name="Read" onChange={onChange} />);
    expect(
      screen.getByRole('radio', { name: 'No icon yet' }).props.accessibilityState.checked,
    ).toBe(true);
    await fireEvent.press(screen.getByRole('radio', { name: 'Book' }));
    expect(onChange).toHaveBeenCalledWith('book-open');
    expect(screen.queryByRole('radio', { name: 'No icon yet' })).toBeNull();
    expect(screen.getByRole('radio', { name: 'Book' }).props.accessibilityState.checked).toBe(true);
  });

  it('keeps a chosen icon first when the name does not suggest it', async () => {
    await renderWithProviders(<Harness name="Read" initial="dog" />);
    expect(radioNames()[0]).toBe('Dog');
    expect(radioNames()).toHaveLength(6);
  });

  it('picks from the full grid', async () => {
    const onChange = jest.fn();
    await renderWithProviders(<Harness name="" onChange={onChange} />);
    await fireEvent.press(screen.getByRole('button', { name: 'More' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Flower' }));
    expect(onChange).toHaveBeenCalledWith('flower-2');
  });

  it('marks the field required and shows its error', async () => {
    await renderWithProviders(
      <IconPicker name="" value="unknown" onChange={() => {}} error="Pick an icon." />,
    );
    expect(screen.getByLabelText('Icon, required')).toBeTruthy();
    expect(screen.getByText('Pick an icon.')).toBeTruthy();
  });
});
