import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  BackHandler,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppStore } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { useMotion } from '@/ui/motion';
import { Text } from '@/ui/Text';
import { Touchable } from '@/ui/Touchable';
import { ART_SIZE, PAGES } from './pages';

const TOTAL = PAGES.length;

/**
 * The four onboarding pages, swiped or moved with Next. `first`: the app's root on a fresh phone;
 * leaving it (Skip, Back on page 1, Not now, Add your first habit) marks it seen and puts Today
 * in its place (Add then opens the form over Today). `replay`: opened from Settings; it never
 * changes seen and ends back on Settings (Add, with no habits yet, opens the form in its place).
 */
export function OnboardingScreen({ mode }: { mode: 'first' | 'replay' }) {
  const { t } = useTranslation();
  const { colors, radius, space } = useTheme();
  const motion = useMotion();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const markSeen = useAppStore((s) => s.markOnboardingSeen);
  const hasHabits = useAppStore((s) => Object.keys(s.bundles).length > 0);
  const [page, setPage] = useState(0);
  const pager = useRef<ScrollViewInstance | null>(null);
  const left = useRef(false);
  const announced = useRef(0);

  const goTo = useCallback(
    (next: number) => {
      setPage(next);
      pager.current?.scrollTo({ x: next * width, animated: !motion.reduced });
    },
    [width, motion.reduced],
  );

  const onSwipe = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width <= 0) return;
    const next = Math.round(e.nativeEvent.contentOffset.x / width);
    setPage(Math.min(TOTAL - 1, Math.max(0, next)));
  };

  // A screen reader hears where it is after every change; on opening, the page's label says it.
  useEffect(() => {
    if (announced.current === page) return;
    announced.current = page;
    AccessibilityInfo.announceForAccessibility(t('onboarding.page', { n: page + 1, total: TOTAL }));
  }, [page, t]);

  // The window changed size (a split screen, a fold): keep the same page in view.
  useEffect(() => {
    pager.current?.scrollTo({ x: page * width, animated: false });
    // Only the width moves the pager here; page changes scroll in goTo or by the swipe itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width]);

  const leave = useCallback(
    (to: 'today' | 'form') => {
      if (left.current) return;
      left.current = true;
      if (mode === 'replay') {
        if (to === 'form') router.replace('/habit/new');
        else if (router.canGoBack()) router.back();
        else router.replace('/');
        return;
      }
      markSeen();
      router.replace('/');
      if (to === 'form') router.push('/habit/new');
    },
    [mode, markSeen, router],
  );

  // Android Back: the previous page; on the first page of a first run, Today (onboarding is the
  // root, so the system would close the app). Replayed, page 1 goes back to Settings as usual.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (left.current) return true;
      if (page > 0) {
        goTo(page - 1);
        return true;
      }
      if (mode === 'first') {
        leave('today');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [page, mode, goTo, leave]);

  const last = page === TOTAL - 1;
  const done = mode === 'replay' && hasHabits;
  const pageOf = t('onboarding.page', { n: page + 1, total: TOTAL });

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.bg }]}>
      <View
        style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: space.md }}
      >
        <Touchable
          accessibilityRole="button"
          accessibilityLabel={t('onboarding.skip')}
          onPress={() => leave('today')}
          style={{ alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.md }}
        >
          <Text variant="label" color="primary">
            {t('onboarding.skip')}
          </Text>
        </Touchable>
      </View>
      <ScrollView
        ref={pager}
        testID="onboarding-pager"
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onSwipe}
        style={styles.fill}
      >
        {PAGES.map((p, i) => {
          const title = t(p.title);
          const body = t(p.body);
          const current = i === page;
          return (
            <View
              key={p.title}
              testID={`onboarding-slot-${i}`}
              style={{ width }}
              accessibilityElementsHidden={!current}
              importantForAccessibility={current ? 'auto' : 'no-hide-descendants'}
            >
              <ScrollView
                testID={`onboarding-page-scroll-${i}`}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{
                  flexGrow: 1,
                  justifyContent: 'center',
                  paddingHorizontal: space.xl,
                  paddingVertical: space.lg,
                  gap: space['2xl'],
                }}
              >
                <View
                  testID={`onboarding-art-${i}`}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                  style={{ height: ART_SIZE, alignItems: 'center', justifyContent: 'center' }}
                >
                  <p.Art />
                </View>
                <View
                  testID={`onboarding-page-${i}`}
                  accessible
                  // The position is part of the page's one stop, so page 1 reads it too.
                  accessibilityLabel={`${title} ${body} ${t('onboarding.page', { n: i + 1, total: TOTAL })}`}
                  style={{ gap: space.md }}
                >
                  <Text variant="title" style={styles.center}>
                    {title}
                  </Text>
                  <Text color="inkMuted" style={styles.center}>
                    {body}
                  </Text>
                </View>
              </ScrollView>
            </View>
          );
        })}
      </ScrollView>
      <View style={{ paddingHorizontal: space.xl, paddingBottom: space.lg, gap: space.lg }}>
        <View
          testID="onboarding-dots"
          accessibilityLabel={pageOf}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ flexDirection: 'row', justifyContent: 'center', gap: space.sm }}
        >
          {PAGES.map((p, i) => (
            <View
              key={p.title}
              style={{
                // The current dot is longer as well as darker, so colour is not the only sign.
                width: i === page ? space.xl : space.sm,
                height: space.sm,
                borderRadius: radius.pill,
                backgroundColor: i === page ? colors.primary : colors.border,
              }}
            />
          ))}
        </View>
        {!last ? (
          <Button label={t('onboarding.next')} onPress={() => goTo(page + 1)} />
        ) : done ? (
          <Button label={t('onboarding.done')} onPress={() => leave('today')} />
        ) : (
          <View style={{ gap: space.sm }}>
            <Button label={t('onboarding.addFirst')} onPress={() => leave('form')} />
            <Button
              label={t('onboarding.notNow')}
              tone="secondary"
              onPress={() => leave('today')}
            />
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 }, center: { textAlign: 'center' } });
