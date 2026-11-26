import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/ui/Button';
import { Sheet } from '@/ui/Sheet';
import { TextField } from '@/ui/TextField';
import type { Measure } from '@/domain/types';
import { parseAmountInput } from '@/lib/format';
import type { AppSettings } from '@/state/store';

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
    const value = parseAmountInput(text, p.measure);
    if (value === null) {
      setError(t('errors.amountInvalid'));
      return;
    }
    reset();
    p.onSubmit(value);
  };

  const label =
    p.measure === 'money'
      ? t('amount.money', { currency: p.currency })
      : p.measure === 'minutes'
        ? t('amount.minutes')
        : t('amount.count');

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
