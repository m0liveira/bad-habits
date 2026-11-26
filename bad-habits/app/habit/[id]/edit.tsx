import { useLocalSearchParams } from 'expo-router';
import { HabitFormScreen } from '@/features/habitForm/HabitFormScreen';

export default function EditHabitScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <HabitFormScreen mode="edit" habitId={id} />;
}
