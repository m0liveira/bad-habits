import { useLocalSearchParams } from 'expo-router';
import { HabitFormScreen } from '@/features/habitForm/HabitFormScreen';

/** Create a habit; `?restartFrom=<id>` restarts that finished habit instead. */
export default function CreateHabitScreen() {
  const { restartFrom } = useLocalSearchParams<{ restartFrom?: string }>();
  return restartFrom ? (
    <HabitFormScreen mode="restart" fromHabitId={restartFrom} />
  ) : (
    <HabitFormScreen mode="create" />
  );
}
