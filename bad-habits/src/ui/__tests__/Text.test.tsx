import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { Text } from '../Text';

describe('Text', () => {
  it('applies the ink color and tabular numbers under the dark scheme', async () => {
    await render(
      <ThemeProvider forcedScheme="dark">
        <Text numeric>12</Text>
      </ThemeProvider>,
    );
    const style = StyleSheet.flatten(screen.getByText('12').props.style);
    expect(style).toMatchObject({ color: '#EDE7DA', fontVariant: ['tabular-nums'] });
  });
});
