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
});
