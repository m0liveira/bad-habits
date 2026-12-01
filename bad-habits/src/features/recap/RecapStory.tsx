import { type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AccessibilityInfo,
  type GestureResponderEvent,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { RotateCcw, X } from 'lucide-react-native';
import { useAppStore } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { recapColors } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { useMotion } from '@/ui/motion';
import { Screen } from '@/ui/Screen';
import { Snackbar } from '@/ui/Snackbar';
import { Text } from '@/ui/Text';
import { Touchable } from '@/ui/Touchable';
import { useScreenReader } from '@/ui/useScreenReader';
import { autoOpenYear } from './autoOpen';
import { RecapCardView } from './RecapCardView';
import { recapCards, type RecapCard } from './recapModel';
import { shareCardImage } from './shareCard';
import { ShareCardFrame } from './ShareCardFrame';
import { useRecap } from './useRecap';

/**
 * A hold only pauses. React Native skips onPress after a long press only when onLongPress is
 * set, so without this the release after a hold would change the card.
 */
const holdOnly = (): void => undefined;

/** Where the share frame waits while it is captured: laid out, but off the screen and unread. */
const OFF_SCREEN = { position: 'absolute', left: -10000, top: 0 } as const;

/** How long a card stays before the story moves on by itself. */
export const ADVANCE_MS = 6000;

const TRACK_OPACITY = 0.35;

/** How far a touch may move up or down and still be a tap. */
const DRAG_SLOP = 10;

/** The kind message for a year with no recap, and a way out. */
export function RecapUnavailable(p: { onDone(): void }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: 'center', gap: space.xl }}>
        <Text accessibilityLiveRegion="polite">{t('recap.unavailable')}</Text>
        <Button label={t('recap.done')} onPress={p.onDone} />
      </View>
    </Screen>
  );
}

/** A text button in the card's light ink, for the controls drawn over a recap card. */
function InkButton(p: {
  label: string;
  onPress(): void;
  filled?: boolean;
  color: string;
  /** Stretches across the width of its column. */
  block?: boolean;
}) {
  const { radius, space } = useTheme();
  return (
    <Touchable
      accessibilityRole="button"
      accessibilityLabel={p.label}
      onPress={p.onPress}
      radius={radius.sm}
      rippleColor={recapColors.shape}
      style={{
        alignItems: 'center',
        justifyContent: 'center',
        alignSelf: p.block ? 'stretch' : undefined,
        paddingHorizontal: space.xl,
        borderRadius: radius.sm,
        borderWidth: 1,
        borderColor: recapColors.ink,
        backgroundColor: p.filled ? recapColors.ink : 'transparent',
      }}
    >
      <Text variant="label" style={{ color: p.filled ? p.color : recapColors.ink }}>
        {p.label}
      </Text>
    </Touchable>
  );
}

/** One thin bar per card: past cards full, the current one filling, later ones empty. */
function ProgressBars(p: { count: number; index: number; fill: { value: number } }) {
  const { t } = useTranslation();
  const { radius, space } = useTheme();
  const fillStyle = useAnimatedStyle(() => ({ width: `${p.fill.value * 100}%` }));
  return (
    <View
      accessible
      accessibilityLabel={t('recap.position', { n: p.index + 1, total: p.count })}
      style={{ flex: 1, flexDirection: 'row', gap: space.xs }}
    >
      {Array.from({ length: p.count }, (_, i) => (
        <View
          key={i}
          style={{
            flex: 1,
            height: space.xs,
            borderRadius: radius.pill,
            overflow: 'hidden',
          }}
        >
          <View
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: recapColors.shape, opacity: TRACK_OPACITY },
            ]}
          />
          {i < p.index ? (
            <View style={{ flex: 1, backgroundColor: recapColors.ink }} />
          ) : i === p.index ? (
            <Animated.View
              style={[{ height: '100%', backgroundColor: recapColors.ink }, fillStyle]}
            />
          ) : null}
        </View>
      ))}
    </View>
  );
}

/**
 * The year in review as a full-screen story (spec §5.4). Tap the right two-thirds to go on, the
 * left third to go back, hold to pause. Cards move on every ADVANCE_MS unless reduced motion or a
 * screen reader is on; then nothing runs on a timer and Next/Back buttons show instead.
 * Share sends the card on screen as an image; the story waits while that runs.
 */
export function RecapStory(p: { year: number; preview?: boolean; onClose(): void }) {
  const recap = useRecap(p.year, p.preview);
  const currency = useAppStore((s) => s.settings.currency);
  const { t } = useTranslation();
  const cards = useMemo(
    () => (recap === null ? [] : recapCards(recap, t, currency)),
    [recap, t, currency],
  );
  const markRecapShown = useAppStore((s) => s.markRecapShown);
  // However it was opened, so closing it doesn't open it again by itself.
  const counts = useAppStore((s) => autoOpenYear(s.today) === p.year) && !p.preview;
  const shown = counts && cards.length > 0;
  useEffect(() => {
    if (!shown) return;
    try {
      markRecapShown(p.year);
    } catch (e) {
      // Only bookkeeping, so the story goes on: at worst it opens by itself once more.
      console.warn('Could not mark the review as shown.', e);
    }
  }, [shown, markRecapShown, p.year]);
  if (cards.length === 0) return <RecapUnavailable onDone={p.onClose} />;
  return <Story year={p.year} cards={cards} currency={currency} onClose={p.onClose} />;
}

function Story(p: {
  year: number;
  cards: RecapCard[];
  currency: Parameters<typeof RecapCardView>[0]['currency'];
  onClose(): void;
}) {
  const { t } = useTranslation();
  const { space, size } = useTheme();
  const insets = useSafeAreaInsets();
  const motion = useMotion();
  const screenReader = useScreenReader();
  const auto = !motion.reduced && !screenReader;
  const [rawIndex, setIndex] = useState(0);
  // The list can get shorter while the story is open (a reload, a new day): stay on its end.
  const index = Math.min(rawIndex, p.cards.length - 1);
  const [held, setHeld] = useState(false);
  // The card being shared: its frame is mounted off-screen only while this is set.
  const [sharing, setSharing] = useState<RecapCard | null>(null);
  const [shareFailed, setShareFailed] = useState(false);
  const frameRef = useRef<ComponentRef<typeof View>>(null);
  const captured = useRef(false);
  const card = p.cards[index];
  const last = index === p.cards.length - 1;
  const paused = held || sharing !== null;

  const startShare = () => {
    if (sharing !== null) return;
    captured.current = false;
    setShareFailed(false);
    setSharing(card);
  };
  // Capture once the frame has been laid out; onLayout can run again, the share only once.
  const onFrameReady = () => {
    if (captured.current) return;
    captured.current = true;
    shareCardImage(frameRef)
      .catch((e: unknown) => {
        console.warn('Could not share the card.', e);
        setShareFailed(true);
      })
      .finally(() => setSharing(null));
  };

  const fill = useSharedValue(0);
  // Time left on the current card; reset whenever the card changes.
  const remaining = useRef(ADVANCE_MS);
  const shownIndex = useRef(index);

  // Watch again starts clean: no hold and no old share error carry over.
  const replay = () => {
    setHeld(false);
    setShareFailed(false);
    setIndex(0);
  };
  // The heights of the controls over the last card, so its text stays clear of them at any font
  // size. The top one is the same on every card. The bottom one is only read from the last card's
  // own stack (an earlier card's single row is shorter); until it reports, it is estimated from
  // the buttons that will show (Done and Share, and Back without autoplay).
  const [topHeight, setTopHeight] = useState(size.touchMin);
  const [stackHeight, setStackHeight] = useState<number | null>(null);
  const stackButtons = auto || index === 0 ? 2 : 3;
  const bottomHeight = stackHeight ?? stackButtons * size.touchMin + (stackButtons - 1) * space.md;

  // A card change also ends a hold: the zone that would report its release may be gone by then.
  const next = useCallback(() => {
    setHeld(false);
    setIndex((i) => Math.min(i + 1, p.cards.length - 1));
  }, [p.cards]);
  const back = useCallback(() => {
    setHeld(false);
    setIndex((i) => Math.max(Math.min(i, p.cards.length - 1) - 1, 0));
  }, [p.cards]);
  // On the last card a drag that starts in the left third must not count as a tap.
  const pressedAt = useRef<number | undefined>(undefined);
  const goBackFromTap = (e: GestureResponderEvent) => {
    const from = pressedAt.current;
    const to = e?.nativeEvent?.pageY;
    if (last && from !== undefined && to !== undefined && Math.abs(to - from) > DRAG_SLOP) return;
    back();
  };

  // Focus stays on Next or Back while the card changes, so TalkBack reads the new card aloud.
  const announced = useRef(index);
  useEffect(() => {
    if (announced.current === index) return;
    announced.current = index;
    if (screenReader) AccessibilityInfo.announceForAccessibility(card.a11y);
  }, [index, screenReader, card]);

  useEffect(() => {
    if (shownIndex.current !== index) {
      shownIndex.current = index;
      remaining.current = ADVANCE_MS;
    }
    if (!auto) {
      fill.set(1);
      return;
    }
    if (remaining.current === ADVANCE_MS) fill.set(0);
    if (paused || last) {
      if (last) fill.set(1);
      return;
    }
    const started = Date.now();
    const ms = remaining.current;
    fill.set(withTiming(1, { duration: ms, easing: Easing.linear }));
    const timer = setTimeout(next, ms);
    return () => {
      clearTimeout(timer);
      cancelAnimation(fill);
      remaining.current = Math.max(0, ms - (Date.now() - started));
    };
  }, [index, auto, paused, last, next, fill]);

  return (
    <View style={{ flex: 1, backgroundColor: card.color }}>
      <StatusBar style="light" />
      <RecapCardView
        key={card.key}
        card={card}
        currency={p.currency}
        reserve={
          last
            ? {
                top: insets.top + space.md + topHeight + space.md,
                bottom: bottomHeight + insets.bottom + space.xl + space.md,
              }
            : undefined
        }
      />

      {screenReader ? null : (
        // On the last card only the left third is a tap area, so the text can be scrolled.
        <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { flexDirection: 'row' }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('recap.previousCard')}
            onPress={goBackFromTap}
            onPressIn={(e) => {
              pressedAt.current = e?.nativeEvent?.pageY;
              setHeld(true);
            }}
            onPressOut={() => setHeld(false)}
            onLongPress={holdOnly}
            style={last ? { width: '33.33%' } : { flex: 1 }}
          />
          {last ? null : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('recap.nextCard')}
              onPress={next}
              onPressIn={() => setHeld(true)}
              onPressOut={() => setHeld(false)}
              onLongPress={holdOnly}
              style={{ flex: 2 }}
            />
          )}
        </View>
      )}

      <View
        testID="recap-top-controls"
        onLayout={(e) => setTopHeight(e.nativeEvent.layout.height)}
        style={{
          position: 'absolute',
          top: insets.top + space.md,
          left: space.lg,
          right: space.sm,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.sm,
        }}
      >
        <ProgressBars count={p.cards.length} index={index} fill={fill} />
        <Touchable
          accessibilityRole="button"
          accessibilityLabel={last ? t('recap.watchAgain') : t('recap.close')}
          onPress={last ? replay : p.onClose}
          rippleColor={recapColors.shape}
          style={{ alignItems: 'center', justifyContent: 'center' }}
        >
          {last ? (
            <RotateCcw size={size.icon} color={recapColors.ink} strokeWidth={1.75} />
          ) : (
            <X size={size.icon} color={recapColors.ink} strokeWidth={1.75} />
          )}
        </Touchable>
      </View>

      <View
        pointerEvents="box-none"
        testID="recap-bottom-controls"
        style={{
          position: 'absolute',
          bottom: insets.bottom + space.xl,
          left: space.lg,
          right: space.lg,
          gap: space.md,
        }}
      >
        {last ? (
          <View
            testID="recap-last-actions"
            onLayout={(e) => setStackHeight(e.nativeEvent.layout.height)}
            style={{ gap: space.md }}
          >
            <InkButton
              label={t('recap.done')}
              onPress={p.onClose}
              filled
              block
              color={card.color}
            />
            <InkButton label={t('recap.share')} onPress={startShare} block color={card.color} />
            {!auto && index > 0 ? (
              <InkButton label={t('recap.back')} onPress={back} block color={card.color} />
            ) : null}
          </View>
        ) : (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
            {!auto && index > 0 ? (
              <InkButton label={t('recap.back')} onPress={back} color={card.color} />
            ) : (
              <View />
            )}
            <InkButton label={t('recap.share')} onPress={startShare} color={card.color} />
            {!auto ? (
              <InkButton label={t('recap.next')} onPress={next} filled color={card.color} />
            ) : (
              <View />
            )}
          </View>
        )}
      </View>

      {sharing ? (
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={OFF_SCREEN}
        >
          <ShareCardFrame
            ref={frameRef}
            card={sharing}
            year={p.year}
            currency={p.currency}
            onReady={onFrameReady}
          />
        </View>
      ) : null}
      <Snackbar
        message={t('recap.shareFailed')}
        visible={shareFailed}
        onHide={() => setShareFailed(false)}
      />
    </View>
  );
}
