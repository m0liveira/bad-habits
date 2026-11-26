import { useLocalSearchParams } from 'expo-router';
import { HabitFormScreen } from '@/features/habitForm/HabitFormScreen';

/** Create a habit; `?from=<id>` pre-fills it from a finished habit (restart). */
export default function CreateHabitScreen() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  return from ? (
    <HabitFormScreen mode="restart" fromHabitId={from} />
  ) : (
    <HabitFormScreen mode="create" />
  );
}
