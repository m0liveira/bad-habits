import type { TFunction } from 'i18next';
import type { Recap, RecapTopHabit } from '@/domain/recap';
import { formatAmount, formatAmountUnit, formatISODate, groupNumber, unitName } from '@/lib/format';
import type { AppSettings } from '@/state/store';
import { recapColors } from '@/theme/tokens';

export type RecapCardKind =
  | 'intro'
  | 'days'
  | 'top'
  | 'streak'
  | 'comebacks'
  | 'levels'
  | 'limit'
  | 'growth'
  | 'month'
  | 'compare'
  | 'summary';

export interface RecapCard {
  key: string;
  kind: RecapCardKind;
  color: string;
  overline: string;
  big: string | null;
  bigValue: number | null;
  line: string;
  icon?: string;
  ladder?: { from: number; to: number; levels: number };
  compare?: { label: string; last: string; now: string }[];
  a11y: string;
}

type Draft = Omit<RecapCard, 'color' | 'a11y' | 'big' | 'bigValue'> & { bigValue?: number };

const shortDate = (iso: string): string => formatISODate(iso, { month: 'short', day: 'numeric' });

/** A grouped count with its unit ("2,140 pages"); other measures use the app formatter. */
function totalText(top: RecapTopHabit, currency: AppSettings['currency'], t: TFunction): string {
  if (top.measure !== 'count') return formatAmountUnit(top.total, top.measure, currency, null, t);
  const amount = groupNumber(top.total);
  const unit = unitName(top.total, top.unit, top.unitOne);
  return unit ? t('common.amountWithUnit', { amount, unit }) : amount;
}

function topCard(
  top: RecapTopHabit,
  index: number,
  currency: AppSettings['currency'],
  t: TFunction,
): Draft {
  return {
    key: `top-${top.habitId}`,
    kind: 'top',
    overline: t(index === 0 ? 'recap.topOverlineFirst' : 'recap.topOverlineNext'),
    bigValue: top.daysShownUp,
    line:
      top.measure === 'check'
        ? t('recap.topCheck', { name: top.name })
        : t('recap.topTotal', { name: top.name, total: totalText(top, currency, t) }),
    icon: top.icon,
  };
}

/** The story cards of a recap, in spec §5.3 order; cards with nothing to say are left out. */
export function recapCards(r: Recap, t: TFunction, currency: AppSettings['currency']): RecapCard[] {
  const drafts: Draft[] = [];
  const since = r.since === null ? null : shortDate(r.since);

  drafts.push({
    key: 'intro',
    kind: 'intro',
    overline:
      since === null ? t('recap.introOverline') : t('recap.introOverlineSince', { date: since }),
    line:
      since === null
        ? t('recap.intro', { year: r.year })
        : t('recap.introSince', { year: r.year, date: since }),
  });

  if (r.daysShownUp > 0) {
    drafts.push({
      key: 'days',
      kind: 'days',
      overline: t('recap.daysOverline'),
      bigValue: r.daysShownUp,
      line: t('recap.days'),
    });
  }

  r.top.forEach((top, i) => drafts.push(topCard(top, i, currency, t)));

  if (r.bestStreak !== null && r.bestStreak.length > 0) {
    const { length, name, period } = r.bestStreak;
    drafts.push({
      key: 'streak',
      kind: 'streak',
      overline: t('recap.streakOverline'),
      bigValue: length,
      line: t('recap.streak', { count: length, name, context: period }),
    });
  }

  if (r.comebacks > 0) {
    drafts.push({
      key: 'comebacks',
      kind: 'comebacks',
      overline: t('recap.comebacksOverline'),
      bigValue: r.comebacks,
      line: t('recap.comebacks', { count: r.comebacks }),
    });
  }

  if (r.levelUps > 0 || r.completed > 0) {
    const levelsFirst = r.levelUps > 0;
    const count = levelsFirst ? r.levelUps : r.completed;
    const main = t(levelsFirst ? 'recap.levelUps' : 'recap.completed', { count });
    const also =
      levelsFirst && r.completed > 0 ? ` ${t('recap.alsoCompleted', { count: r.completed })}` : '';
    drafts.push({
      key: 'levels',
      kind: 'levels',
      overline: t('recap.levelsOverline'),
      bigValue: count,
      line: `${main}${also}`,
    });
  }

  if (r.withinLimit !== null && r.withinLimit.days > 0) {
    drafts.push({
      key: 'limit',
      kind: 'limit',
      overline: t('recap.limitOverline'),
      bigValue: r.withinLimit.days,
      line: t('recap.limit', { count: r.withinLimit.days, names: r.withinLimit.names.join(', ') }),
    });
  }

  if (r.growth !== null && r.growth.levels > 0) {
    const g = r.growth;
    const fmt = (v: number): string =>
      formatAmountUnit(v, g.measure, currency, g.unit, t, g.unitOne);
    drafts.push({
      key: `growth-${g.habitId}`,
      kind: 'growth',
      overline: t('recap.growthOverline'),
      bigValue: g.levels,
      line: t('recap.growth', {
        count: g.levels,
        name: g.name,
        from: fmt(g.from),
        to: fmt(g.to),
        context: g.period,
      }),
      ladder: { from: g.from, to: g.to, levels: g.levels },
    });
  }

  if (r.strongestMonth !== null && r.strongestMonth.days > 0) {
    const { month, days } = r.strongestMonth;
    const first = `${String(r.year).padStart(4, '0')}-${String(month).padStart(2, '0')}-01`;
    drafts.push({
      key: 'month',
      kind: 'month',
      overline: t('recap.monthOverline'),
      bigValue: days,
      line: t('recap.month', { count: days, month: formatISODate(first, { month: 'long' }) }),
    });
  }

  if (r.previous !== null) {
    const p = r.previous;
    drafts.push({
      key: 'compare',
      kind: 'compare',
      overline: t('recap.compareOverline', { year: r.year - 1 }),
      line: r.daysShownUp > p.daysShownUp ? t('recap.compareMore') : t('recap.compareSteady'),
      compare: [
        { label: t('recap.compareDays'), last: String(p.daysShownUp), now: String(r.daysShownUp) },
        { label: t('recap.compareEntries'), last: String(p.entries), now: String(r.entries) },
        { label: t('recap.compareLevelUps'), last: String(p.levelUps), now: String(r.levelUps) },
      ],
    });
  }

  const parts: string[] = [];
  if (r.daysShownUp > 0) parts.push(t('recap.summaryDays', { count: r.daysShownUp }));
  if (r.top.length > 0) parts.push(t('recap.summaryTop', { name: r.top[0].name }));
  if (r.bestStreak !== null && r.bestStreak.length > 0) {
    parts.push(
      t('recap.summaryStreak', { count: r.bestStreak.length, context: r.bestStreak.period }),
    );
  }
  if (r.levelUps > 0) parts.push(t('recap.summaryLevelUps', { count: r.levelUps }));
  drafts.push({
    key: 'summary',
    kind: 'summary',
    overline: t('recap.summaryOverline', { year: r.year }),
    line: parts.join(' · '),
  });

  return drafts.map((d, i) => {
    const { bigValue, ...rest } = d;
    const big = bigValue === undefined ? null : formatAmount(bigValue, 'count', currency);
    const spoken = d.compare
      ? `${d.line} ${d.compare.map((c) => t('recap.compareSpoken', c)).join(' ')}`
      : d.line;
    return {
      ...rest,
      color: recapColors.cards[i % recapColors.cards.length],
      big,
      bigValue: bigValue ?? null,
      a11y: big === null ? `${d.overline}. ${spoken}` : `${big} ${d.line}`,
    };
  });
}
