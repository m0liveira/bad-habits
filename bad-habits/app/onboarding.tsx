import { useLocalSearchParams } from 'expo-router';
import { OnboardingScreen } from '@/features/onboarding/OnboardingScreen';

/** `/onboarding?mode=first|replay`: the root on a fresh phone's first run, or replayed from Settings. */
export default function OnboardingRoute() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  return <OnboardingScreen mode={mode === 'replay' ? 'replay' : 'first'} />;
}
