// Expo config plugin: keeps Android's expanded dark theme from repainting the app.
//
// Without it Expo generates AppTheme from Theme.AppCompat.Light. Android's expanded dark theme
// (Android 16 QPR2+, Settings > Accessibility > Color and motion > Dark theme > Expanded) then
// force-inverts the app whenever the phone is dark, which also overrode the in-app "Light"
// choice. The app draws its own light and dark palettes in JavaScript, so the native theme only
// has to say "not a light-only app".
//
// Reported behaviour (no official docs found): ViewRootImpl.determineForceDarkType skips the
// inversion only for a theme that is not declared light, so `android:isLightTheme=false` is the
// opt-out that matters; `forceDarkAllowed=false` alone does not stop it on Android 17. Both are
// set, plus a DayNight parent. isLightTheme only feeds the force-dark decision, so declaring it
// false is harmless while the phone is light.
const { withAndroidStyles } = require('expo/config-plugins');

const PARENT = 'Theme.AppCompat.DayNight.NoActionBar';

function setItem(style, name, value) {
  style.item = style.item ?? [];
  const existing = style.item.find((item) => item.$.name === name);
  if (existing) existing._ = value;
  else style.item.push({ $: { name }, _: value });
}

module.exports = function withDayNightTheme(config) {
  return withAndroidStyles(config, (mod) => {
    const appTheme = mod.modResults.resources.style?.find((style) => style.$.name === 'AppTheme');
    if (!appTheme) throw new Error('withDayNightTheme: AppTheme not found in styles.xml');
    appTheme.$.parent = PARENT;
    setItem(appTheme, 'android:isLightTheme', 'false');
    setItem(appTheme, 'android:forceDarkAllowed', 'false');
    return mod;
  });
};
