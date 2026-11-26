import { useTranslation } from 'react-i18next';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';

export default function CreateHabitScreen() {
  const { t } = useTranslation();
  return (
    <Screen>
      <Text variant="display">{t('form.createTitle')}</Text>
    </Screen>
  );
}
