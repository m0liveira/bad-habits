import * as Haptics from 'expo-haptics';

/** Light tap for a log or a toggle. Failures (no haptic engine) are ignored. */
export function hapticLight(): void {
  try {
    void Promise.resolve(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)).catch(() => {});
  } catch {
    // haptics are a nicety, never an error
  }
}

/** Lightest tick, for each count of a hold. Failures are ignored. */
export function hapticTick(): void {
  try {
    void Promise.resolve(Haptics.selectionAsync()).catch(() => {});
  } catch {
    // haptics are a nicety, never an error
  }
}

/** Success pulse for level-up and finish moments. Failures are ignored. */
export function hapticSuccess(): void {
  try {
    void Promise.resolve(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)).catch(
      () => {},
    );
  } catch {
    // haptics are a nicety, never an error
  }
}
