import { Text } from 'react-native';
import { screen } from '@testing-library/react-native';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { Field } from '../Field';
import { TextField } from '../TextField';

describe('Field', () => {
  it('renders label, child and error', async () => {
    await renderWithProviders(
      <Field label="Name" error="Give it a short name.">
        <Text>child</Text>
      </Field>,
    );
    expect(screen.getByText('Name')).toBeTruthy();
    expect(screen.getByText('child')).toBeTruthy();
    expect(screen.getByText('Give it a short name.')).toBeTruthy();
  });

  it('omits the error when none is given', async () => {
    await renderWithProviders(
      <Field label="Name">
        <Text>child</Text>
      </Field>,
    );
    expect(screen.queryByText('Give it a short name.')).toBeNull();
  });

  it('reads a text field error with the input', async () => {
    const { rerender } = await renderWithProviders(<TextField label="Name" value="" />);
    expect(screen.getByLabelText('Name').props.accessibilityHint).toBeUndefined();
    await rerender(<TextField label="Name" value="" error="Give it a short name." />);
    expect(screen.getByLabelText('Name').props.accessibilityHint).toBe('Give it a short name.');
  });
});
