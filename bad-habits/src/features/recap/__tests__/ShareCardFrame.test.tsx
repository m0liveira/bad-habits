import { screen } from '@testing-library/react-native';
import { recapColors } from '@/theme/tokens';
import { renderWithProviders } from '../../../../test/renderWithProviders';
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

  it('shows the footer once on the summary card', async () => {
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
