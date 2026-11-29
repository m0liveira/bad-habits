import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { SegmentedTabs } from '../SegmentedTabs';

describe('SegmentedTabs', () => {
  it('switches tab and marks the selected one', async () => {
    const onChange = jest.fn();
    await renderWithProviders(
      <SegmentedTabs
        accessibilityLabel="Period"
        value="day"
        onChange={onChange}
        tabs={[
          { value: 'day', label: 'Daily', count: '1/3' },
          { value: 'week', label: 'Weekly' },
        ]}
      />,
    );
    expect(screen.getByLabelText('Period').props.accessibilityRole).toBe('tablist');
    expect(screen.getByRole('tab', { name: 'Daily, 1/3' }).props.accessibilityState.selected).toBe(
      true,
    );
    expect(screen.getByRole('tab', { name: 'Weekly' }).props.accessibilityState.selected).toBe(
      false,
    );
    await fireEvent.press(screen.getByRole('tab', { name: 'Weekly' }));
    expect(onChange).toHaveBeenCalledWith('week');
  });
});
