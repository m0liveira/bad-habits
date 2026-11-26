import { useIsFocused } from 'expo-router';

/** True while this screen is the one in front; screens kept mounted underneath report false. */
export function useScreenFocused(): boolean {
  return useIsFocused();
}
