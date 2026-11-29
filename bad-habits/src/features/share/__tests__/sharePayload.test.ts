import { emptyDraft, type HabitDraft } from '@/domain/habitForm';
import type { HabitBundle } from '@/data/repository';
import { makeHabit, makeRevision } from '../../../../test/factories';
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
});

describe('fitsQr', () => {
  it('fits a QR code with every capped field at its maximum', () => {
    const d = { ...draft, name: 'n'.repeat(40), unit: 'u'.repeat(20), why: 'Because I want to' };
    expect(fitsQr(shareLink(d))).toBe(true);
  });

  it('does not fit a QR code with a very long why', () => {
    expect(fitsQr(shareLink({ ...draft, why: 'w'.repeat(2000) }))).toBe(false);
  });
});
