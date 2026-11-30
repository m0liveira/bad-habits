import { screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { EmptyState } from '../EmptyState';

describe('EmptyState', () => {
  it('shows the illustration, title, body and action', async () => {
    await renderWithProviders(
      <EmptyState
        illustration="journal"
        title="Nothing here yet"
        body="Start small."
        action={<Text>Add one</Text>}
      />,
    );
    expect(screen.getByText('Nothing here yet')).toBeTruthy();
    expect(screen.getByText('Start small.')).toBeTruthy();
    expect(screen.getByText('Add one')).toBeTruthy();
    expect(
      screen.getByTestId('illustration-journal', { includeHiddenElements: true }),
    ).toBeTruthy();
  });

  it('centres itself in the space it is given', async () => {
    await renderWithProviders(<EmptyState illustration="journal" title="Nothing here yet" />);
    // flexGrow, not flex: 1, so it still has its own height inside a scroll content (gallery).
    expect(StyleSheet.flatten(screen.getByTestId('empty-state').props.style)).toMatchObject({
      flexGrow: 1,
      justifyContent: 'center',
    });
  });

  it('draws the shelf', async () => {
    await renderWithProviders(<EmptyState illustration="shelf" title="Quiet shelf" />);
    expect(screen.getByTestId('illustration-shelf', { includeHiddenElements: true })).toBeTruthy();
  });
});
