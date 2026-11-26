import { useLocalSearchParams } from 'expo-router';
import { FinishScreen } from '@/features/moments/FinishScreen';

export default function FinishHabitScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <FinishScreen habitId={id} />;
}
