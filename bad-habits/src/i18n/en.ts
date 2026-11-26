export const en = {
  tabs: {
    today: 'Today',
    completed: 'Completed',
    settings: 'Settings',
  },
  home: {
    title: 'Today',
    finishBanner: "Goal reached. Choose what's next.",
    emptyTitle: 'No habits yet',
    emptyBody: 'Start with one small habit. You can grow it gradually.',
    addHabit: 'Add a habit',
  },
  a11y: {
    behindPace: 'behind pace',
    overLimit: 'over the limit',
  },
  card: {
    done: 'Done',
    logToday: 'Log today',
  },
  detail: {
    why: 'Why',
    history: 'History',
    edit: 'Edit',
  },
  form: {
    readOnly: 'To change this, create a new habit.',
    intention: 'I will {{action}} at {{time}}{{whenWhere}}.',
    save: 'Save',
    cancel: 'Cancel',
  },
  moments: {
    afterMiss: 'Missed yesterday. Today keeps your streak alive.',
    counterReset: 'Fresh start on this level. One good day gets you going.',
    levelDrop: 'Stepping back to {{target}} for now. Small steps still count.',
    finishTitle: 'You did it!',
    levelUpTitle: 'Level {{level}}: {{target}} a day',
    levelUpTitle_week: 'Level {{level}}: {{target}} a week',
    levelUpTitle_month: 'Level {{level}}: {{target}} a month',
  },
  completed: {
    title: 'Completed',
    empty: 'Finished habits will appear here.',
  },
  settings: {
    title: 'Settings',
    currency: 'Currency',
    theme: 'Theme',
  },
  notifications: {
    eveningCheck_one: '{{count}} habit left today.',
    eveningCheck_other: '{{count}} habits left today.',
  },
  common: {
    ok: 'OK',
    cancel: 'Cancel',
    save: 'Save',
    delete: 'Delete',
  },
  errors: {
    nameRequired: 'Give your habit a name.',
    nameTooLong: 'Try a shorter name.',
    comboNotAllowed: 'That combination is not available. Try a different mix.',
    goalPositive: 'Enter a goal above zero.',
    startPercentRange: 'Pick a starting point between 1 and 100 percent.',
    baselineAboveLimit: 'Your starting amount should be above your limit.',
    limitNonNegative: 'Your limit can be zero or more.',
    targetPositive: 'Enter a target above zero.',
    finalTotalAboveTarget: 'The final total should be above your daily target.',
    timeInvalid: 'Pick a time like 21:00.',
    amountInvalid: 'Enter an amount above zero.',
  },
} as const;
