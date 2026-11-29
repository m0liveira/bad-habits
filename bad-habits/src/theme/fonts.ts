import {
  Lora_400Regular,
  Lora_400Regular_Italic,
  Lora_500Medium,
  Lora_600SemiBold,
} from '@expo-google-fonts/lora';
import { useFonts } from 'expo-font';

export { loraFamily } from './fontFamilies';

/** Loads the bundled fonts. `error` is set if loading failed; the app then runs on system fonts. */
export function useAppFonts(): { loaded: boolean; error: Error | null } {
  const [loaded, error] = useFonts({
    Lora_400Regular,
    Lora_400Regular_Italic,
    Lora_500Medium,
    Lora_600SemiBold,
  });
  return { loaded, error };
}
