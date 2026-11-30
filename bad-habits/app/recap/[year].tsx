import { useLocalSearchParams, useRouter } from 'expo-router';
import { RecapStory } from '@/features/recap/RecapStory';

/** `/recap/<year>`: that year's review as a full-screen story. */
export default function RecapRoute() {
  const { year } = useLocalSearchParams<{ year?: string | string[] }>();
  const router = useRouter();
  const raw = Array.isArray(year) ? year[0] : year;
  const parsed = raw !== undefined && /^\d{4}$/.test(raw) ? Number(raw) : NaN;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return <RecapStory year={parsed} onClose={close} />;
}
