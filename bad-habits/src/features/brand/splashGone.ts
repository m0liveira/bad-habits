import { createContext } from 'react';

/**
 * Whether the animated splash has gone. The app's root provides false while it shows on a launch,
 * so what lies under it (onboarding's first page) waits to play; true everywhere else.
 */
export const SplashGone = createContext(true);
