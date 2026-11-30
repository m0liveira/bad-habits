import { useState } from 'react';
import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import { useTranslation } from 'react-i18next';
import { Button } from '@/ui/Button';
import { Sheet } from '@/ui/Sheet';
import { TextField } from '@/ui/TextField';
import type { Measure } from '@/domain/types';
import { amountLabel } from '@/lib/format';
import type { AppSettings } from '@/state/store';
import { readLogAmount } from './readAmount';

/** Asks for an amount (minutes, a count or money) and reports it in storage units. */
export function AmountSheet(p: {
  open: boolean;
  measure: Measure;
  currency: AppSettings['currency'];
  onSubmit(value: number): void;
  onClose(): void;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | undefined>();

  const reset = () => {
    setText('');
    setError(undefined);
  };

  const submit = () => {
    const { value, error: message } = readLogAmount(text, p.measure, t);
    if (value === undefined) {
      setError(message);
      return;
    }
    reset();
    p.onSubmit(value);
  };

  const label = amountLabel(p.measure, p.currency, t);

  return (
    <Sheet
      open={p.open}
      title={t('amount.title')}
      onClose={() => {
        reset();
        p.onClose();
      }}
    >
      <TextField
        input={BottomSheetTextInput}
        label={label}
        value={text}
        onChangeText={(next) => {
          setText(next);
          setError(undefined);
        }}
        error={error}
        keyboardType={p.measure === 'money' ? 'decimal-pad' : 'number-pad'}
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      <Button label={t('amount.add')} onPress={submit} />
    </Sheet>
  );
}
