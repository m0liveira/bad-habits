import type { ComponentRef, Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { PixelRatio, View } from 'react-native';
import type { AppSettings } from '@/state/store';
import { RecapCardView } from './RecapCardView';
import type { RecapCard } from './recapModel';
import { SHARE_IMAGE } from './shareCard';

/**
 * The size the share card is laid out at: the 9:16 shape of the image. Text keeps its token sizes,
 * so it reads as it does on the story card.
 */
export const SHARE_FRAME = { width: 360, height: 640 } as const;

/**
 * One recap card as the still image people share: no progress bars, buttons or close, the
 * final numbers, and "Bad Habits · <year>" along the bottom (left out on the summary card, whose
 * overline already says it). `onReady` runs on layout, once it can be captured.
 *
 * The captured view is exactly SHARE_IMAGE in this phone's pixels, so nothing is resampled; the
 * card inside is laid out at SHARE_FRAME and drawn scaled to fill it.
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
  const ratio = PixelRatio.get();
  const frame = { width: SHARE_IMAGE.width / ratio, height: SHARE_IMAGE.height / ratio };
  const scale = frame.width / SHARE_FRAME.width;
  return (
    <View
      ref={ref}
      testID="recap-share-frame"
      collapsable={false}
      onLayout={p.onReady}
      style={[frame, { backgroundColor: p.card.color }]}
    >
      <View
        testID="recap-share-content"
        style={[
          SHARE_FRAME,
          {
            position: 'absolute',
            top: 0,
            left: 0,
            transform: [{ scale }],
            transformOrigin: 'top left',
          },
        ]}
      >
        <RecapCardView
          card={p.card}
          currency={p.currency}
          variant="share"
          frame={{ ...SHARE_FRAME, scale }}
          footer={p.card.overline === footer ? undefined : footer}
        />
      </View>
    </View>
  );
}
