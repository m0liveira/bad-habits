import { useCallback, useMemo, useState } from 'react';
import {
  allowedMeasures,
  PERIODS,
  validateDraft,
  type DraftErrors,
  type HabitDraft,
} from '@/domain/habitForm';
import { amountToEditText, parseAmountInput, singularOf } from '@/lib/format';

export type AmountField = 'finalGoal' | 'baseline' | 'limit' | 'target' | 'finalTotal';
export type AmountTexts = Partial<Record<AmountField, string>>;
const AMOUNT_FIELDS: AmountField[] = ['finalGoal', 'baseline', 'limit', 'target', 'finalTotal'];

/** The text a stored number is edited as (money is held in cents). */
function toText(value: number | undefined, measure: HabitDraft['measure']): string {
  return value === undefined ? '' : amountToEditText(value, measure);
}

/** Parses typed text; a limit may be zero, every other amount must be above zero. */
function parseText(text: string, field: AmountField, measure: HabitDraft['measure']) {
  if (field === 'limit' && /^0+([.,]0*)?$/.test(text.trim())) return 0;
  return parseAmountInput(text, measure) ?? undefined;
}

function textsFor(draft: HabitDraft): AmountTexts {
  const texts: AmountTexts = {};
  for (const field of AMOUNT_FIELDS) texts[field] = toText(draft[field], draft.measure);
  return texts;
}

/** Keeps the draft consistent after the kind, measure or period changes. */
function normalize(draft: HabitDraft): HabitDraft {
  const next = { ...draft };
  const measures = allowedMeasures(next.kind);
  if (!measures.includes(next.measure)) next.measure = measures[0];
  if (!PERIODS.includes(next.period)) next.period = PERIODS[0];
  if (next.kind === 'cut_down' && next.limit === undefined) next.limit = 0;
  if (next.kind === 'fixed' && next.endless === undefined) next.endless = true;
  return next;
}

export function useHabitForm(initial: HabitDraft) {
  const [draft, setDraft] = useState<HabitDraft>(() => normalize(initial));
  const [texts, setTexts] = useState<AmountTexts>(() => textsFor(normalize(initial)));
  const [touched, setTouched] = useState<ReadonlySet<string>>(new Set());
  const [attempted, setAttempted] = useState(false);
  /** Once the singular is edited by hand, typing the plural no longer fills it. */
  const [unitOneEdited, setUnitOneEdited] = useState(
    () => initial.unitOne !== singularOf(initial.unit),
  );

  const allErrors = useMemo<DraftErrors>(() => {
    const errors = validateDraft(draft);
    // A switched-off reminder keeps its time but never blocks saving.
    if (!draft.reminder.enabled) {
      delete errors['reminder.time'];
      // Its field is hidden; the store keeps no over-long when/where of a reminder that is off.
      delete errors['reminder.whenWhere'];
    }
    return errors;
  }, [draft]);

  const set = <K extends keyof HabitDraft>(key: K, value: HabitDraft[K]): void => {
    const next = normalize({ ...draft, [key]: value });
    if (key === 'unitOne') setUnitOneEdited(true);
    if (key === 'unit' && !unitOneEdited) next.unitOne = singularOf(next.unit);
    if (next.measure !== draft.measure) {
      for (const field of AMOUNT_FIELDS) {
        const text = texts[field];
        if (text) next[field] = parseText(text, field, next.measure);
      }
    }
    setDraft(next);
    if (next.limit === 0 && draft.limit === undefined) {
      setTexts((old) => ({ ...old, limit: '0' }));
    }
  };

  const setAmountText = (field: AmountField, text: string): void => {
    setTexts((old) => ({ ...old, [field]: text }));
    setDraft((current) => ({ ...current, [field]: parseText(text, field, current.measure) }));
  };

  const blur = useCallback((key: string) => setTouched((old) => new Set(old).add(key)), []);

  const submitAttempt = useCallback((): boolean => {
    setAttempted(true);
    return Object.keys(allErrors).length === 0;
  }, [allErrors]);

  const errors = useMemo<DraftErrors>(() => {
    const shown: DraftErrors = {};
    for (const key of Object.keys(allErrors) as (keyof DraftErrors)[]) {
      if (attempted || touched.has(key)) shown[key] = allErrors[key];
    }
    return shown;
  }, [allErrors, attempted, touched]);

  return {
    draft,
    texts,
    set,
    setAmountText,
    errors,
    valid: Object.keys(allErrors).length === 0,
    touched,
    blur,
    submitAttempt,
  };
}

export type HabitFormApi = ReturnType<typeof useHabitForm>;
