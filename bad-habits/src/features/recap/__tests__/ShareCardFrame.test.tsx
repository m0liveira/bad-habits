import { screen } from '@testing-library/react-native';
import { PixelRatio, StyleSheet } from 'react-native';
import { recapColors } from '@/theme/tokens';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { RecapCardView } from '../RecapCardView';
import type { RecapCard } from '../recapModel';
import { ShareCardFrame } from '../ShareCardFrame';

const card = (over: Partial<RecapCard> = {}): RecapCard => ({
  key: 'days',
  kind: 'days',
  color: recapColors.cards[0],
  overline: 'Showing up',
  big: '40',
  bigValue: 40,
  line: 'days you showed up for at least one habit.',
  a11y: '40 days you showed up for at least one habit.',
  ...over,
});

describe('ShareCardFrame', () => {
  it('renders the share version without progress bars or buttons, with the footer', async () => {
    await renderWithProviders(<ShareCardFrame card={card()} year={2026} currency="EUR" />);
    expect(screen.getByText('Bad Habits · 2026')).toBeOnTheScreen();
    // The final number at once, no count-up.
    expect(screen.getByText('40')).toBeOnTheScreen();
    expect(screen.queryByText('Share')).toBeNull();
    expect(screen.queryByLabelText('Share')).toBeNull();
    expect(screen.queryByLabelText('Close')).toBeNull();
    expect(screen.queryByLabelText(/Card \d+ of/)).toBeNull();
  });

  it('keeps a long name in full, wrapped and never cut or sliding', async () => {
    const line = 'days with Read a chapter of a novel every evening before bed.';
    await renderWithProviders(
      <ShareCardFrame card={card({ kind: 'top', line })} year={2026} currency="EUR" />,
    );
    expect(screen.getByText(line).props.numberOfLines).toBeUndefined();
    expect(screen.queryByTestId('sliding-box')).toBeNull();
  });

  describe.each([1, 2, 2.625, 3, 3.5])('on a phone of density %d', (ratio) => {
    beforeEach(() => jest.spyOn(PixelRatio, 'get').mockReturnValue(ratio));
    afterEach(() => jest.restoreAllMocks());

    it('the captured frame is 1080 by 1920 pixels at every density', async () => {
      await renderWithProviders(<ShareCardFrame card={card()} year={2026} currency="EUR" />);
      const frame = StyleSheet.flatten(screen.getByTestId('recap-share-frame').props.style);
      expect(frame.width).toBeCloseTo(1080 / ratio, 6);
      expect(frame.height).toBeCloseTo(1920 / ratio, 6);
      // As Android rounds a 32-bit dp size to pixels: a whole 1080 by 1920, so no resample.
      expect(Math.round(Math.fround(frame.width) * ratio)).toBe(1080);
      expect(Math.round(Math.fround(frame.height) * ratio)).toBe(1920);

      const content = StyleSheet.flatten(screen.getByTestId('recap-share-content').props.style);
      expect(content).toMatchObject({ width: 360, height: 640, transformOrigin: 'top left' });
      expect(content.transform).toEqual([{ scale: 3 / ratio }]);
      // Laid out from the corner, never stretched or shrunk to the frame.
      expect(content).toMatchObject({ position: 'absolute', top: 0, left: 0 });
    });

    it('draws the icon at its size in the image, not scaled up from the phone', async () => {
      await renderWithProviders(
        <ShareCardFrame card={card({ icon: 'book-open' })} year={2026} currency="EUR" />,
      );
      const icon = screen.getByTestId('habit-icon-book-open', { includeHiddenElements: true });
      // react-native-svg draws a bitmap of its own layout size (whole dp only) and Android scales
      // that bitmap, so it needs at least the 28 dp at 3 pixels each that the image shows.
      const drawn = Number(icon.props.bbWidth);
      expect(Number.isInteger(drawn)).toBe(true);
      expect(drawn * ratio).toBeGreaterThanOrEqual(28 * 3);
      expect(drawn * ratio).toBeLessThan(28 * 3 + ratio);
    });
  });

  it("the share image ignores the phone's font size", async () => {
    const compare = [{ label: 'Days', last: '11', now: '22' }];
    const full = card({ icon: 'book-open', compare });
    const texts = ['Showing up', '40', full.line, 'Days', '11', '22'];
    const { rerender } = await renderWithProviders(
      <ShareCardFrame card={full} year={2026} currency="EUR" />,
    );
    for (const text of [...texts, 'Bad Habits · 2026']) {
      expect([text, screen.getByText(text).props.allowFontScaling]).toEqual([text, false]);
    }

    await rerender(<RecapCardView card={{ ...full, bigValue: null }} currency="EUR" />);
    for (const text of texts) {
      expect([text, screen.getByText(text).props.allowFontScaling]).toEqual([text, true]);
    }
  });

  it('the footer sits below the content, not over it', async () => {
    await renderWithProviders(<ShareCardFrame card={card()} year={2026} currency="EUR" />);
    const footer = screen.getByText('Bad Habits · 2026');
    const body = screen.getByLabelText(card().a11y);
    expect(StyleSheet.flatten(footer.props.style).position).toBeUndefined();
    const siblings = footer.parent?.children ?? [];
    expect(siblings).toContain(body);
    expect(siblings.indexOf(footer)).toBeGreaterThan(siblings.indexOf(body));
    // Tall content keeps its height and pushes the footer down instead of spilling over it.
    const style = StyleSheet.flatten(body.props.style);
    expect(style).toMatchObject({ flexGrow: 1 });
    expect(style.flex).toBeUndefined();
    expect(style.flexShrink ?? 0).toBe(0);
  });

  it('the summary card has no footer', async () => {
    await renderWithProviders(
      <ShareCardFrame
        card={card({ key: 'summary', kind: 'summary', overline: 'Bad Habits · 2026' })}
        year={2026}
        currency="EUR"
      />,
    );
    expect(screen.getAllByText('Bad Habits · 2026')).toHaveLength(1);
  });
});
