import { useLocalSearchParams } from 'expo-router';
import { DetailScreen } from '@/features/detail/DetailScreen';
import { useAppStore } from '@/state/store';

export default function HabitDetailScreen() {
  const { id, log } = useLocalSearchParams<{ id: string; log?: string }>();
  const active = useAppStore((s) => s.bundles[id]?.habit.status === 'active');
  // Finished and archived habits open read only.
  const readOnly = useAppStore((s) => s.bundles[id] !== undefined) && !active;
  // Only an active habit opens straight on the amount entry.
  return <DetailScreen habitId={id} readOnly={readOnly} openAmount={log === '1' && active} />;
}
