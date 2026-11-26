import { useLocalSearchParams } from 'expo-router';
import { DetailScreen } from '@/features/detail/DetailScreen';
import { useAppStore } from '@/state/store';

export default function HabitDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const active = useAppStore((s) => s.bundles[id]?.habit.status === 'active');
  // Finished and archived habits open read only.
  const readOnly = useAppStore((s) => s.bundles[id] !== undefined) && !active;
  return <DetailScreen habitId={id} readOnly={readOnly} />;
}
