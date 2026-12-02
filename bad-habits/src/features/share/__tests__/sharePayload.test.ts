import { emptyDraft, type HabitDraft } from '@/domain/habitForm';
import type { HabitBundle } from '@/data/repository';
import { makeDecision, makeHabit, makeRevision } from '../../../../test/factories';
import { fitsQr, readShareParam, shareDraft, shareLink } from '../sharePayload';

const TODAY = '2026-11-20';
const PREFIX = 'badhabits://share?h=';

const paramOf = (link: string): string => link.slice(PREFIX.length);
const b64 = (value: unknown): string =>
  Buffer.from(JSON.stringify(value), 'utf8').toString('base64url');

const bundleOf = (over: Partial<HabitBundle>): HabitBundle => ({
  habit: makeHabit({ name: 'Read', unit: null, why: 'Calm', identity: 'a reader' }),
  revisions: [makeRevision()],
  logs: [],
  decisions: [],
  reminder: null,
  ...over,
});

const draft: HabitDraft = {
  ...emptyDraft,
  name: 'Read',
  icon: 'book-open',
  finalGoal: 30,
  startPercent: 20,
};

describe('shareDraft', () => {
  it('shares the current goal from the original start (option B)', () => {
    const bundle = bundleOf({
      revisions: [
        makeRevision({ id: 'r1', effectiveFrom: '2026-11-01', finalGoal: 30, startPercent: 20 }),
        makeRevision({
          id: 'r2',
          effectiveFrom: '2026-11-10',
          finalGoal: 45,
          startPercent: null,
          startTarget: 24,
        }),
      ],
    });
    const shared = shareDraft(bundle, TODAY);
    expect(shared).toMatchObject({ finalGoal: 45, startPercent: 20 });
    expect(shared.startTarget).toBeUndefined();
  });

  it('shares a cut-down habit from its original baseline to its current limit', () => {
    const base = { kind: 'cut_down' as const, finalGoal: null, startPercent: null };
    const bundle = bundleOf({
      habit: makeHabit({ kind: 'cut_down', measure: 'count', unit: 'cigs' }),
      revisions: [
        makeRevision({ ...base, id: 'r1', effectiveFrom: '2026-11-01', baseline: 6, limit: 2 }),
        makeRevision({ ...base, id: 'r2', effectiveFrom: '2026-11-10', baseline: 3, limit: 1 }),
      ],
    });
    expect(shareDraft(bundle, TODAY)).toMatchObject({
      kind: 'cut_down',
      unit: 'cigs',
      baseline: 6,
      limit: 1,
    });
  });

  describe('after a restart', () => {
    const decisions = [
      makeDecision('completed', '2026-11-10'),
      makeDecision('restored', '2026-11-12'),
    ];

    it("shares a restarted habit from the current journey's start", () => {
      const bundle = bundleOf({
        decisions,
        revisions: [
          makeRevision({ id: 'r1', effectiveFrom: '2026-11-01', finalGoal: 30, startPercent: 20 }),
          makeRevision({ id: 'r2', effectiveFrom: '2026-11-12', finalGoal: 50, startPercent: 40 }),
          makeRevision({
            id: 'r3',
            effectiveFrom: '2026-11-15',
            finalGoal: 60,
            startPercent: 70,
            startTarget: 30,
          }),
        ],
      });
      const shared = shareDraft(bundle, TODAY);
      expect(shared).toMatchObject({ finalGoal: 60, startPercent: 40 });
      expect(shared.startTarget).toBeUndefined();
    });

    it("finds the restart's revision at the start of its week", () => {
      const base = { finalGoal: null, startPercent: null };
      const bundle = bundleOf({
        habit: makeHabit({ kind: 'cut_down', measure: 'count', unit: 'cigs', period: 'week' }),
        decisions,
        revisions: [
          makeRevision({ ...base, id: 'r1', effectiveFrom: '2026-11-01', baseline: 6, limit: 2 }),
          makeRevision({ ...base, id: 'r2', effectiveFrom: '2026-11-09', baseline: 9, limit: 3 }),
          makeRevision({ ...base, id: 'r3', effectiveFrom: '2026-11-16', baseline: 4, limit: 1 }),
        ],
      });
      expect(shareDraft(bundle, TODAY)).toMatchObject({ baseline: 9, limit: 1 });
    });

    it('shares from the latest of two restarts', () => {
      const bundle = bundleOf({
        decisions: [
          ...decisions,
          makeDecision('completed', '2026-11-14'),
          makeDecision('restored', '2026-11-16'),
        ],
        revisions: ['2026-11-01', '2026-11-12', '2026-11-16'].map((effectiveFrom, i) =>
          makeRevision({ id: `r${i}`, effectiveFrom, startPercent: 20 + 10 * i }),
        ),
      });
      expect(shareDraft(bundle, TODAY).startPercent).toBe(40);
    });

    it('an archive and restore is not a restart', () => {
      const bundle = bundleOf({
        decisions: [makeDecision('archived', '2026-11-10'), makeDecision('restored', '2026-11-12')],
        revisions: [
          makeRevision({ id: 'r1', effectiveFrom: '2026-11-01', startPercent: 20 }),
          makeRevision({ id: 'r2', effectiveFrom: '2026-11-12', startPercent: 40 }),
        ],
      });
      expect(shareDraft(bundle, TODAY).startPercent).toBe(20);
    });
  });

  it('carries the reminder, or the default when there is none', () => {
    expect(shareDraft(bundleOf({}), TODAY).reminder).toEqual(emptyDraft.reminder);
    const reminder = {
      habitId: 'habit-1',
      enabled: true,
      time: '08:30',
      daysMask: 0b0111110,
      whenWhere: null,
    };
    expect(shareDraft(bundleOf({ reminder }), TODAY).reminder).toEqual({
      enabled: true,
      time: '08:30',
      daysMask: 0b0111110,
      whenWhere: '',
    });
  });
});

describe('share link', () => {
  it('round-trips a draft through the link', () => {
    const link = shareLink(draft);
    expect(link.startsWith(PREFIX)).toBe(true);
    expect(paramOf(link)).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(readShareParam(paramOf(link))).toEqual(draft);
  });

  it('round-trips non-ASCII text', () => {
    const d = { ...draft, name: 'Ler ✨', why: 'Dormir é melhor' };
    expect(readShareParam(paramOf(shareLink(d)))).toEqual(d);
  });

  it('carries unitOne', () => {
    const habit = makeHabit({ measure: 'count', unit: 'glasses', unitOne: 'glass' });
    const shared = shareDraft(bundleOf({ habit }), TODAY);
    expect(shared.unitOne).toBe('glass');
    expect(readShareParam(paramOf(shareLink(shared)))?.unitOne).toBe('glass');
  });

  it('shares the rule result for a habit without a stored singular', () => {
    const habit = makeHabit({ measure: 'count', unit: 'pages', unitOne: null });
    expect(shareDraft(bundleOf({ habit }), TODAY).unitOne).toBe('page');
    expect(shareDraft(bundleOf({}), TODAY).unitOne).toBe('');
  });

  it('opens an older link without unitOne', () => {
    const { unitOne: _unitOne, ...older } = { ...draft, measure: 'count', unit: 'pages' };
    expect(readShareParam(b64({ v: 1, ...older }))).toEqual({ ...older, unitOne: 'page' });
  });

  it('reads a blank singular as the rule result', () => {
    const count = { ...draft, measure: 'count', unit: 'pages' };
    expect(readShareParam(b64({ v: 1, ...count, unitOne: '' }))?.unitOne).toBe('page');
    expect(readShareParam(b64({ v: 1, ...count, unitOne: '  ' }))?.unitOne).toBe('page');
  });

  it('keeps a blank singular blank for a habit without a unit', () => {
    expect(readShareParam(b64({ v: 1, ...draft, unit: '', unitOne: '' }))?.unitOne).toBe('');
    const habit = makeHabit({ measure: 'minutes', unit: null, unitOne: '' });
    expect(shareDraft(bundleOf({ habit }), TODAY).unitOne).toBe('');
  });

  it.each([[3], [null], [['page']]])('rejects the singular unit %p', (unitOne) => {
    expect(readShareParam(b64({ v: 1, ...draft, unitOne }))).toBeNull();
  });

  it('refuses a draft with text over the import caps, and takes it at the caps', () => {
    const at = (over: Partial<HabitDraft>) => readShareParam(b64({ v: 1, ...draft, ...over }));
    expect(at({ why: 'a'.repeat(20_001) })).toBeNull();
    expect(at({ identity: 'a'.repeat(20_001) })).toBeNull();
    expect(at({ name: 'a'.repeat(201) })).toBeNull();
    expect(at({ unit: 'a'.repeat(101) })).toBeNull();
    expect(at({ unitOne: 'a'.repeat(101) })).toBeNull();
    expect(at({ reminder: { ...draft.reminder, whenWhere: 'a'.repeat(20_001) } })).toBeNull();
    expect(at({ why: 'a'.repeat(20_000) })).not.toBeNull();
  });

  it('keeps reading a link with keys this build does not know', () => {
    expect(readShareParam(b64({ v: 1, ...draft, later: 'x' }))).toMatchObject(draft);
  });

  it('rejects a damaged, unknown-version or incomplete payload', () => {
    expect(readShareParam('%%%')).toBeNull();
    expect(readShareParam(Buffer.from('not json').toString('base64url'))).toBeNull();
    expect(readShareParam(b64({ v: 2, ...draft }))).toBeNull();
    expect(readShareParam(b64({ v: 1 }))).toBeNull();
    expect(readShareParam(b64({ v: 1, ...draft, kind: 'nope' }))).toBeNull();
    expect(readShareParam(b64({ v: 1, ...draft, icon: 'not-an-icon' }))).toBeNull();
    expect(readShareParam(b64({ v: 1, ...draft, finalGoal: 'x' }))).toBeNull();
    expect(readShareParam(b64({ v: 1, ...draft, reminder: { enabled: true } }))).toBeNull();
  });

  // Anything a link brings in must be a value a backup of this phone accepts later.
  it.each([
    ['a fractional goal', { finalGoal: 2.5 }],
    ['a fractional amount of cents', { target: 150.7 }],
    ['a negative baseline', { baseline: -3 }],
    ['a fractional start percent', { startPercent: 20.5 }],
    ['a negative limit', { limit: -1 }],
    ['a fractional final total', { finalTotal: 0.1 }],
  ])('rejects %s', (_, patch) => {
    expect(readShareParam(b64({ v: 1, ...draft, ...patch }))).toBeNull();
  });

  it.each([
    ['an eighth day', 128],
    ['a huge mask', 999],
    ['a negative mask', -1],
    ['a fractional mask', 3.5],
  ])('rejects reminder days with %s', (_, daysMask) => {
    expect(
      readShareParam(b64({ v: 1, ...draft, reminder: { ...draft.reminder, daysMask } })),
    ).toBeNull();
  });

  it('accepts every day and no day', () => {
    for (const daysMask of [0, 127]) {
      const d = { ...draft, reminder: { ...draft.reminder, daysMask } };
      expect(readShareParam(paramOf(shareLink(d)))).toEqual(d);
    }
  });
});

describe('UTF-8 in links', () => {
  /** A valid payload whose name is replaced by the given raw bytes. */
  const withNameBytes = (bytes: number[]): string => {
    const json = Buffer.from(JSON.stringify({ v: 1, ...draft, name: '@@' }), 'utf8');
    const at = json.indexOf('@@');
    return Buffer.concat([
      json.subarray(0, at),
      Buffer.from(bytes),
      json.subarray(at + 2),
    ]).toString('base64url');
  };

  it.each(['Ler ✨', 'Dormir é melhor', 'Ler 📚 à noite', '中文 🧘‍♀️'])('round-trips %s', (text) => {
    const d = { ...draft, name: text, why: text, identity: text };
    const link = shareLink(d);
    expect(readShareParam(paramOf(link))).toEqual(d);
    // The link carries standard UTF-8, so another phone (or Node) reads it the same way.
    expect(JSON.parse(Buffer.from(paramOf(link), 'base64url').toString('utf8')).why).toBe(text);
  });

  it('reads a link encoded elsewhere', () => {
    expect(readShareParam(b64({ v: 1, ...draft, name: 'Ler ✨ 📚' }))?.name).toBe('Ler ✨ 📚');
  });

  it.each([
    ['a stray continuation byte', [0x80]],
    ['an invalid byte', [0xff]],
    ['a truncated sequence', [0xe2, 0x9c]],
    ['an overlong encoding', [0xc0, 0x80]],
    ['an encoded surrogate', [0xed, 0xa0, 0x80]],
    ['a code point past U+10FFFF', [0xf4, 0x90, 0x80, 0x80]],
  ])('rejects %s', (_, bytes) => {
    expect(readShareParam(withNameBytes(bytes))).toBeNull();
  });

  describe('without TextEncoder and TextDecoder', () => {
    const { TextEncoder: encoder, TextDecoder: decoder } = globalThis;
    beforeEach(() => {
      delete (globalThis as { TextEncoder?: unknown }).TextEncoder;
      delete (globalThis as { TextDecoder?: unknown }).TextDecoder;
    });
    afterEach(() => {
      globalThis.TextEncoder = encoder;
      globalThis.TextDecoder = decoder;
    });

    it('still makes, reads and measures links', () => {
      const d = { ...draft, name: 'Ler ✨', why: 'Dormir é melhor 📚' };
      const link = shareLink(d);
      expect(readShareParam(paramOf(link))).toEqual(d);
      expect(readShareParam(withNameBytes([0xff]))).toBeNull();
      expect(fitsQr(link)).toBe(true);
    });
  });
});

describe('fitsQr', () => {
  it('fits a QR code with every capped field at its maximum', () => {
    const d = {
      ...draft,
      name: 'n'.repeat(40),
      unit: 'u'.repeat(20),
      unitOne: 'u'.repeat(20),
      why: 'Because I want to',
    };
    expect(fitsQr(shareLink(d))).toBe(true);
  });

  it('does not fit a QR code with a very long why', () => {
    expect(fitsQr(shareLink({ ...draft, why: 'w'.repeat(2000) }))).toBe(false);
  });
});
