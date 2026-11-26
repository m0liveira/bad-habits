import {
  Lora_400Regular,
  Lora_400Regular_Italic,
  Lora_500Medium,
  Lora_600SemiBold,
} from '@expo-google-fonts/lora';
import { useFonts } from 'expo-font';

export { loraFamily } from './fontFamilies';

/** Loads the bundled fonts; true once they are ready to render. */
export function useAppFonts(): boolean {
  const [loaded] = useFonts({
    Lora_400Regular,
    Lora_400Regular_Italic,
    Lora_500Medium,
    Lora_600SemiBold,
  });
  return loaded;
}
