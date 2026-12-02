import {
  allowedMeasures,
  draftToRevisionFields,
  emptyDraft,
  implementationIntention,
  previewFor,
  validateDraft,
  type HabitDraft,
} from '../habitForm';

const read30: HabitDraft = { ...emptyDraft, name: 'Read', icon: 'book-open', finalGoal: 30 };
const fixedBase: HabitDraft = {
  ...emptyDraft,
  name: 'Save',
  icon: 'piggy-bank',
  kind: 'fixed',
  measure: 'count',
};

describe('previewFor', () => {
  it('previews a build-up ladder with its level-up cadence and duration', () => {
    expect(previewFor(read30)).toEqual({
      ladder: [6, 12, 18, 24, 30],
      levelUpEvery: 14,
      estimatedWeeks: 12,
    });
  });

  it('starts the ladder from a carried-over startTarget after a level up', () => {
    expect(previewFor({ ...read30, finalGoal: 60, startTarget: 30 })?.ladder).toEqual([
      30, 42, 54, 60,
    ]);
  });

  it('never estimates ~0 weeks for a short fixed goal', () => {
    const short = { ...fixedBase, target: 10, endless: false, finalTotal: 30 };
    expect(previewFor(short)?.estimatedWeeks).toBe(1);
  });

  it('returns null while the draft has no final goal', () => {
    expect(previewFor(emptyDraft)).toBeNull();
  });

  it('previews a cut-down ladder', () => {
    const d: HabitDraft = {
      ...emptyDraft,
      name: 'Sugar',
      kind: 'cut_down',
      baseline: 10,
      limit: 0,
    };
    expect(previewFor(d)).toEqual({
      ladder: [8, 6, 4, 2, 0],
      levelUpEvery: 14,
      estimatedWeeks: 12,
    });
  });

  it('returns null for fixed habits without a final total', () => {
    const d: HabitDraft = { ...fixedBase, target: 10 };
    expect(previewFor(d)).toBeNull();
    expect(previewFor({ ...d, finalTotal: 100, endless: true })).toBeNull();
  });

  it('estimates fixed habits from the periods left to the final total', () => {
    const d: HabitDraft = { ...fixedBase, period: 'week', target: 10, finalTotal: 100 };
    expect(previewFor(d)).toEqual({ ladder: [10], levelUpEvery: 0, estimatedWeeks: 10 });
    expect(previewFor({ ...d, period: 'day' })?.estimatedWeeks).toBe(1);
    expect(previewFor({ ...d, period: 'month' })?.estimatedWeeks).toBe(43);
  });
});

describe('allowed combinations', () => {
  it('allows check only for fixed habits', () => {
    expect(allowedMeasures('build_up')).not.toContain('check');
    expect(allowedMeasures('cut_down')).not.toContain('check');
    expect(allowedMeasures('fixed')).toEqual(['check', 'count', 'minutes', 'money']);
  });
});

describe('validateDraft', () => {
  it('accepts a complete draft', () => {
    expect(validateDraft(read30)).toEqual({});
  });

  it('requires a name within the length limit', () => {
    expect(validateDraft({ ...read30, name: '   ' }).name).toBe('nameRequired');
    expect(validateDraft({ ...read30, name: 'x'.repeat(41) }).name).toBe('nameTooLong');
    expect(validateDraft({ ...read30, name: 'x'.repeat(40) }).name).toBeUndefined();
  });

  it('caps the why, the identity and the when/where at 2,000 characters', () => {
    const long = (n: number) => 'x'.repeat(n);
    const reminder = (whenWhere: string) => ({ ...read30.reminder, whenWhere });
    expect(validateDraft({ ...read30, why: long(2001) }).why).toBe('textTooLong');
    expect(validateDraft({ ...read30, identity: long(2001) }).identity).toBe('textTooLong');
    expect(validateDraft({ ...read30, reminder: reminder(long(2001)) })['reminder.whenWhere']).toBe(
      'textTooLong',
    );
    // trim() keeps zero-width spaces, so they count.
    expect(validateDraft({ ...read30, why: '​'.repeat(2001) }).why).toBe('textTooLong');
    expect(
      validateDraft({
        ...read30,
        why: long(2000),
        identity: long(2000),
        reminder: reminder(long(2000)),
      }),
    ).toEqual({});
  });

  it('the question mark is a valid icon', () => {
    expect(validateDraft({ ...read30, icon: 'unknown' })).toEqual({});
  });

  it('requires a short counting unit for count habits only', () => {
    const count = { ...read30, icon: 'book-open', measure: 'count' as const };
    expect(validateDraft({ ...count, unit: '  ' }).unit).toBe('unitRequired');
    expect(validateDraft({ ...count, unit: 'x'.repeat(21) }).unit).toBe('unitTooLong');
    expect(validateDraft({ ...count, unit: 'x'.repeat(20) }).unit).toBeUndefined();
    expect(validateDraft({ ...count, unit: 'pages' }).unit).toBeUndefined();
    expect(validateDraft({ ...read30, icon: 'book-open', unit: '' }).unit).toBeUndefined();
  });

  it('a count habit needs a singular unit', () => {
    const count = { ...read30, icon: 'book-open', measure: 'count' as const, unit: 'pages' };
    const unitOneError = (unitOne: string) => validateDraft({ ...count, unitOne }).unitOne;
    expect(unitOneError('  ')).toBe('unitOneRequired');
    expect(validateDraft({ ...count, unit: ' ', unitOne: 'page' }).unit).toBe('unitRequired');
    expect(unitOneError('x'.repeat(21))).toBe('unitTooLong');
    expect(unitOneError('x'.repeat(20))).toBeUndefined();
    expect(unitOneError('page')).toBeUndefined();
    expect(validateDraft({ ...count, measure: 'minutes', unitOne: '' }).unitOne).toBeUndefined();
  });

  it('rejects measures and periods that do not combine', () => {
    expect(validateDraft({ ...read30, measure: 'check' }).measure).toBe('comboNotAllowed');
  });

  it('a yes/no habit may be weekly or monthly', () => {
    for (const period of ['day', 'week', 'month'] as const) {
      const errors = validateDraft({ ...fixedBase, measure: 'check', period });
      expect(errors.period).toBeUndefined();
      expect(errors.target).toBeUndefined();
      expect(errors.finalTotal).toBeUndefined();
    }
  });

  it('ignores the hidden goal of a yes/no habit', () => {
    const check: HabitDraft = { ...fixedBase, measure: 'check', endless: false };
    for (const goal of [
      { target: undefined },
      { target: 0 },
      { target: 10_000_000 },
      { target: 5, finalTotal: 2 },
    ]) {
      const errors = validateDraft({ ...check, ...goal });
      expect(errors.target).toBeUndefined();
      expect(errors.finalTotal).toBeUndefined();
    }
  });

  it('saves a yes/no habit as once per period, endless', () => {
    const d: HabitDraft = {
      ...fixedBase,
      measure: 'check',
      target: 7,
      finalTotal: 30,
      endless: false,
    };
    expect(draftToRevisionFields(d)).toMatchObject({ target: 1, finalTotal: null, endless: true });
  });

  it('judges the goal again once the measure changes back', () => {
    const d: HabitDraft = {
      ...fixedBase,
      measure: 'count',
      target: 0,
      finalTotal: 30,
      endless: false,
    };
    expect(validateDraft(d).target).toBe('targetPositive');
  });

  it('validates build-up goal and start percent', () => {
    expect(validateDraft({ ...read30, finalGoal: 0 }).finalGoal).toBe('goalPositive');
    expect(validateDraft({ ...read30, startPercent: 5 }).startPercent).toBe('startPercentRange');
    expect(validateDraft({ ...read30, startPercent: 25 }).startPercent).toBe('startPercentRange');
    expect(validateDraft({ ...read30, startPercent: 100 }).startPercent).toBeUndefined();
  });

  it('validates cut-down baseline and limit', () => {
    const cut: HabitDraft = { ...read30, kind: 'cut_down', baseline: 2, limit: 2 };
    expect(validateDraft(cut).baseline).toBe('baselineAboveLimit');
    expect(validateDraft({ ...cut, baseline: 5, limit: -1 }).limit).toBe('limitNonNegative');
    expect(validateDraft({ ...cut, baseline: 5, limit: 0 })).toEqual({});
  });

  it('validates fixed target and final total', () => {
    const fixed: HabitDraft = { ...fixedBase, measure: 'money', target: 10000, finalTotal: 5000 };
    expect(validateDraft(fixed).finalTotal).toBe('finalTotalAboveTarget');
    expect(validateDraft({ ...fixed, target: 0 }).target).toBe('targetPositive');
    expect(validateDraft({ ...fixed, finalTotal: 10000 })).toEqual({});
    expect(validateDraft({ ...fixed, endless: true })).toEqual({});
  });

  it('validates the reminder time as HH:mm', () => {
    const at = (time: string) =>
      validateDraft({ ...read30, reminder: { ...read30.reminder, time } })['reminder.time'];
    expect(at('25:00')).toBe('timeInvalid');
    expect(at('9:00')).toBe('timeInvalid');
    expect(at('12:60')).toBe('timeInvalid');
    expect(at('00:00')).toBeUndefined();
    expect(at('23:59')).toBeUndefined();
  });
});

describe('draftToRevisionFields', () => {
  it('keeps only the fields of the draft kind', () => {
    expect(draftToRevisionFields(read30)).toEqual({
      finalGoal: 30,
      startPercent: 20,
      baseline: null,
      limit: null,
      target: null,
      finalTotal: null,
      endless: false,
    });
    const cut: HabitDraft = {
      ...emptyDraft,
      kind: 'cut_down',
      baseline: 10,
      limit: 2,
      finalGoal: 99,
    };
    expect(draftToRevisionFields(cut)).toEqual({
      finalGoal: null,
      startPercent: null,
      baseline: 10,
      limit: 2,
      target: null,
      finalTotal: null,
      endless: false,
    });
  });

  it('treats fixed habits without a final total as endless', () => {
    const fixed: HabitDraft = { ...fixedBase, target: 3 };
    expect(draftToRevisionFields(fixed)).toMatchObject({
      target: 3,
      finalTotal: null,
      endless: true,
    });
    expect(draftToRevisionFields({ ...fixed, finalTotal: 30 })).toMatchObject({
      finalTotal: 30,
      endless: false,
    });
    expect(draftToRevisionFields({ ...fixed, finalTotal: 30, endless: true })).toMatchObject({
      finalTotal: null,
      endless: true,
    });
  });
});

describe('implementationIntention', () => {
  const reminder = {
    enabled: true,
    time: '21:00',
    daysMask: 127,
    whenWhere: 'after dinner, on the couch',
  };

  it('returns the pieces of the sentence', () => {
    expect(implementationIntention({ ...read30, reminder })).toEqual({
      action: 'read',
      time: '21:00',
      whenWhere: 'after dinner, on the couch',
    });
  });

  it('omits a blank when/where and returns null when the reminder is off', () => {
    const blank = implementationIntention({ ...read30, reminder: { ...reminder, whenWhere: ' ' } });
    expect(blank?.whenWhere).toBeNull();
    expect(
      implementationIntention({ ...read30, reminder: { ...reminder, enabled: false } }),
    ).toBeNull();
  });

  it('caps goals at what the app tracks, with minutes scaled to the period', () => {
    expect(validateDraft({ ...read30, finalGoal: 1440 }).finalGoal).toBeUndefined();
    expect(validateDraft({ ...read30, finalGoal: 1441 }).finalGoal).toBe('goalTooLarge');
    const weekly = { ...read30, period: 'week' as const };
    expect(validateDraft({ ...weekly, finalGoal: 10080 }).finalGoal).toBeUndefined();
    expect(validateDraft({ ...weekly, finalGoal: 10081 }).finalGoal).toBe('goalTooLarge');
    const monthly = { ...read30, period: 'month' as const };
    expect(validateDraft({ ...monthly, finalGoal: 44640 }).finalGoal).toBeUndefined();
    expect(validateDraft({ ...read30, measure: 'count', finalGoal: 1000 }).finalGoal).toBe(
      'goalTooLarge',
    );
    const cut: HabitDraft = {
      ...read30,
      kind: 'cut_down',
      measure: 'count',
      baseline: 1000,
      limit: 0,
    };
    expect(validateDraft(cut).baseline).toBe('goalTooLarge');
    const money: HabitDraft = { ...fixedBase, measure: 'money', target: 100_000_001 };
    expect(validateDraft(money).target).toBe('goalTooLarge');
    const total: HabitDraft = {
      ...fixedBase,
      measure: 'money',
      target: 10_000,
      endless: false,
      finalTotal: 100_000_001,
    };
    expect(validateDraft(total).finalTotal).toBe('goalTooLarge');
  });
});
