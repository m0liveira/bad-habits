import type { ComponentRef, Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { AppSettings } from '@/state/store';
import { RecapCardView } from './RecapCardView';
import type { RecapCard } from './recapModel';

/**
 * The share frame in dp: the 9:16 shape of the 1080×1920 image, which the capture scales up to.
 * Text keeps its token sizes, so it reads as it does on the story card.
 */
export const SHARE_FRAME = { width: 360, height: 640 } as const;

/**
 * One recap card as the still image people share: no progress bars, buttons or close, the
 * final numbers, and "Bad Habits · <year>" along the bottom (left out on the summary card, whose
 * overline already says it). `onReady` runs on layout, once it can be captured.
 */
export function ShareCardFrame({
  ref,
  ...p
}: {
  card: RecapCard;
  year: number;
  currency: AppSettings['currency'];
  ref?: Ref<ComponentRef<typeof View>>;
  onReady?(): void;
}) {
  const { t } = useTranslation();
  const footer = t('recap.summaryOverline', { year: p.year });
  return (
    <View
      ref={ref}
      testID="recap-share-frame"
      collapsable={false}
      onLayout={p.onReady}
      style={[SHARE_FRAME, { backgroundColor: p.card.color }]}
    >
      <RecapCardView
        card={p.card}
        currency={p.currency}
        variant="share"
        frame={SHARE_FRAME}
        footer={p.card.overline === footer ? undefined : footer}
      />
    </View>
  );
}
