import { screen, within } from '@testing-library/react-native';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { GroupHeader } from '../GroupHeader';

describe('GroupHeader', () => {
  it('keeps the chevron beside the title and the count at the far end', async () => {
    await renderWithProviders(
      <GroupHeader title="Build up" trailing="1 / 3 done" closed={false} onToggle={jest.fn()} />,
    );
    const title = within(screen.getByTestId('group-title'));
    expect(title.getByText('Build up')).toBeTruthy();
    expect(title.getByTestId('group-chevron')).toBeTruthy();
    expect(title.queryByText('1 / 3 done')).toBeNull();
    expect(screen.getByText('1 / 3 done')).toBeTruthy();
  });
});
