import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { AmountSheet } from '../AmountSheet';

async function setup(measure: 'minutes' | 'money' = 'minutes') {
  const onSubmit = jest.fn();
  await renderWithProviders(
    <AmountSheet open measure={measure} currency="EUR" onSubmit={onSubmit} onClose={jest.fn()} />,
  );
  return onSubmit;
}

const type = async (text: string) => {
  await fireEvent.changeText(screen.getByLabelText(/^(Minutes|Count|Amount)/), text);
  await fireEvent.press(screen.getByRole('button', { name: 'Add' }));
};

describe('AmountSheet', () => {
  it('uses the sheet-aware text input', async () => {
    await setup();
    expect(screen.getByTestId('sheet-text-input')).toBe(screen.getByLabelText(/^Minutes/));
  });

  it.each(['abc', '0'])('rejects %j with a kind message', async (text) => {
    const onSubmit = await setup();
    await type(text);
    expect(screen.getByText('Enter an amount above zero.')).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits whole minutes', async () => {
    const onSubmit = await setup();
    await type('7');
    expect(onSubmit).toHaveBeenCalledWith(7);
  });

  it('submits money as cents', async () => {
    const onSubmit = await setup('money');
    await type('12,50');
    expect(onSubmit).toHaveBeenCalledWith(1250);
  });

  it('refuses an entry above the cap with a kind message', async () => {
    const onSubmit = await setup();
    await type('1441');
    expect(
      screen.getByText("That's more than one entry can hold. Try a smaller number."),
    ).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
    await type('1440');
    expect(onSubmit).toHaveBeenCalledWith(1440);
  });

  it('accepts ",50" as 0.50', async () => {
    const onSubmit = await setup('money');
    await type(',50');
    expect(onSubmit).toHaveBeenCalledWith(50);
  });
});
