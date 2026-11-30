import { useLocalSearchParams, useRouter } from 'expo-router';
import { RecapStory } from '@/features/recap/RecapStory';

/** `/recap/<year>`: that year's review as a full-screen story. `?preview=1` (dev gallery) shows the year so far. */
export default function RecapRoute() {
  const { year, preview } = useLocalSearchParams<{
    year?: string | string[];
    preview?: string | string[];
  }>();
  const router = useRouter();
  const raw = Array.isArray(year) ? year[0] : year;
  const parsed = raw !== undefined && /^\d{4}$/.test(raw) ? Number(raw) : NaN;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const isPreview = __DEV__ && (Array.isArray(preview) ? preview[0] : preview) === '1';
  return <RecapStory year={parsed} preview={isPreview} onClose={close} />;
}
