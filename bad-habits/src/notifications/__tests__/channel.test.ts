import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

const mocked = jest.mocked(Notifications);

// The channel is created once per app run, so each test loads fresh modules.
function load() {
  let mods!: {
    scheduler: typeof import('../scheduler');
    permissions: typeof import('../permissions');
  };
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('@/i18n').initI18n();
    mods = {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      scheduler: require('../scheduler'),
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      permissions: require('../permissions'),
    };
  });
  return mods;
}

// What expo-notifications 58 does on Android 17: the channel is created, then the result
// fails to convert back to JavaScript.
const conversionError = new Error(
  "Call to function 'ExpoNotificationChannelManager.setNotificationChannelAsync' has been rejected.",
);

describe('reminder channel errors', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'android');
    mocked.setNotificationChannelAsync.mockRejectedValue(conversionError);
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    mocked.setNotificationChannelAsync.mockReset();
    warn.mockRestore();
  });

  it('still schedules the plan', async () => {
    const { scheduler } = load();
    await scheduler.syncNotifications([
      {
        kind: 'evening',
        id: 'evening:2026-11-26',
        date: '2026-11-26',
        hour: 21,
        minute: 30,
        count: 1,
        title: 'Evening check',
        body: '1 habit left today.',
      },
    ]);
    expect(mocked.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalled();
  });

  it('still asks for permission', async () => {
    const undetermined = { status: 'undetermined', granted: false, canAskAgain: true } as never;
    const granted = { status: 'granted', granted: true, canAskAgain: true } as never;
    mocked.getPermissionsAsync.mockResolvedValueOnce(undetermined);
    mocked.requestPermissionsAsync.mockResolvedValueOnce(granted);
    const { permissions } = load();
    await expect(permissions.ensureNotificationPermission()).resolves.toBe(true);
    expect(mocked.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  });
});
