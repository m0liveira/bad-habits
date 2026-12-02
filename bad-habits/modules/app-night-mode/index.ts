import { requireOptionalNativeModule } from 'expo';

/** The app's Theme setting, as the native side understands it. */
export type AppNightMode = 'system' | 'light' | 'dark';

interface AppNightModeNative {
  setAppNightMode(mode: AppNightMode): void;
}

// Only in an Android build that includes this module; null in Expo Go, on iOS and in tests.
const native = requireOptionalNativeModule<AppNightModeNative>('AppNightMode');

/**
 * Tells Android the app's own night mode, so the native splash, the status bar and system dialogs
 * of the next launch follow the app's Theme instead of the phone (Android 12+, API 31:
 * `UiModeManager.setApplicationNightMode`; 'system' follows the phone again). A no-op without the
 * native module and below API 31. The native side catches its own failures, so only converting
 * the argument could throw; the hook's try/catch is a safety net.
 */
export function setAppNightMode(mode: AppNightMode): void {
  native?.setAppNightMode(mode);
}
