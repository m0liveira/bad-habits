import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { SegmentedControl } from '../SegmentedControl';

const options = [
  { value: 'day', label: 'day' },
  { value: 'week', label: 'week' },
];

describe('SegmentedControl', () => {
  it('reports the chosen option and its checked state', async () => {
    const onChange = jest.fn();
    await renderWithProviders(
      <SegmentedControl
        options={options}
        value="day"
        onChange={onChange}
        accessibilityLabel="Period"
      />,
    );
    expect(screen.getByRole('radio', { name: 'day' }).props.accessibilityState).toMatchObject({
      checked: true,
    });
    fireEvent.press(screen.getByText('week'));
    expect(onChange).toHaveBeenCalledWith('week');
  });

  it('read-only shows the caption and ignores presses', async () => {
    const onChange = jest.fn();
    await renderWithProviders(
      <SegmentedControl
        options={options}
        value="day"
        onChange={onChange}
        readOnly
        accessibilityLabel="Period"
      />,
    );
    expect(screen.getByText('To change this, create a new habit.')).toBeTruthy();
    fireEvent.press(screen.getByText('day'));
    expect(onChange).not.toHaveBeenCalled();
  });
});
