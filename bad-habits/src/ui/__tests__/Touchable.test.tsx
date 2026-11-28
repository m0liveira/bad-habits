import { Platform, processColor, StyleSheet } from 'react-native';
import { screen } from '@testing-library/react-native';
import { palettes } from '@/theme/tokens';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { Touchable } from '../Touchable';

describe('Touchable', () => {
  const os = Platform.OS;
  beforeEach(() => {
    Platform.OS = 'android';
  });
  afterEach(() => {
    Platform.OS = os;
  });

  it('ripples soft green inside its own rounded shape', async () => {
    await renderWithProviders(<Touchable testID="t" onPress={() => {}} radius={12} />);
    const t = screen.getByTestId('t');
    // Pressable turns android_ripple into a native foreground ripple on the host view.
    expect(t.props.nativeForegroundAndroid).toMatchObject({
      type: 'RippleAndroid',
      color: processColor(palettes.light.primarySoft),
      borderless: false,
    });
    expect(t.props.nativeBackgroundAndroid).toBeUndefined();
    expect(StyleSheet.flatten(t.props.style)).toMatchObject({
      overflow: 'hidden',
      borderRadius: 12,
    });
  });

  it('lets an explicit borderRadius in style win', async () => {
    await renderWithProviders(
      <Touchable testID="t" onPress={() => {}} style={{ borderRadius: 4 }} />,
    );
    expect(StyleSheet.flatten(screen.getByTestId('t').props.style).borderRadius).toBe(4);
  });
});
