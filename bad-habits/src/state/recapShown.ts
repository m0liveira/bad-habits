/** Set once a year's review has been shown in its season, so it never opens on its own again. */
export const autoShownKey = (year: number): string => `recap.autoShown.${year}`;
