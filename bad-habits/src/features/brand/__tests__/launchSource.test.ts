import * as Notifications from 'expo-notifications';
import { Linking } from 'react-native';
import {
  forgetLaunchSource,
  isLaunchLink,
  launchSource,
  launchSourceAtStart,
} from '../launchSource';

const lastResponse = Notifications.getLastNotificationResponse as jest.Mock;

function initialUrl(url: string | null) {
  jest.spyOn(Linking, 'getInitialURL').mockResolvedValue(url);
}

describe('launchSource', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    lastResponse.mockReturnValue(null);
  });

  it('is plain with no notification response and no link', async () => {
    initialUrl(null);
    await expect(launchSource()).resolves.toBe('plain');
  });

  it('is notification when the app was opened by a notification tap', async () => {
    initialUrl(null);
    lastResponse.mockReturnValue({ actionIdentifier: 'x', notification: {} });
    await expect(launchSource()).resolves.toBe('notification');
  });

  it('is link for a shared-habit link', async () => {
    initialUrl('badhabits://share?h=abc');
    await expect(launchSource()).resolves.toBe('link');
  });

  it('is link for any other app link', async () => {
    initialUrl('badhabits://habit/abc');
    await expect(launchSource()).resolves.toBe('link');
  });

  it.each([
    'exp+bad-habits://expo-development-client/?url=http%3A%2F%2F10.0.0.2%3A8081',
    'badhabits://expo-development-client/?url=http%3A%2F%2F10.0.0.2%3A8081',
    'exp://192.168.1.2:8081',
    'badhabits://',
  ])('counts the development launcher and bare starts as plain (%s)', async (url) => {
    initialUrl(url);
    await expect(launchSource()).resolves.toBe('plain');
  });

  it('is plain when the launch link cannot be read', async () => {
    jest.spyOn(Linking, 'getInitialURL').mockRejectedValue(new Error('no activity'));
    await expect(launchSource()).resolves.toBe('plain');
  });
});

describe('launchSourceAtStart', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    lastResponse.mockReturnValue(null);
    forgetLaunchSource();
  });

  it('asks once per run and gives every caller the first answer', async () => {
    initialUrl('badhabits://share?h=abc');
    jest.mocked(Linking.getInitialURL).mockClear();
    const first = launchSourceAtStart();
    // A notification tapped later, while the app is open, is not how it was launched.
    lastResponse.mockReturnValue({ actionIdentifier: 'x', notification: {} });
    const second = launchSourceAtStart();
    expect(second).toBe(first);
    await expect(second).resolves.toBe('link');
    expect(Linking.getInitialURL).toHaveBeenCalledTimes(1);
  });

  it('asks again after being forgotten, as on a new run', async () => {
    initialUrl(null);
    await expect(launchSourceAtStart()).resolves.toBe('plain');
    forgetLaunchSource();
    lastResponse.mockReturnValue({ actionIdentifier: 'x', notification: {} });
    await expect(launchSourceAtStart()).resolves.toBe('notification');
  });
});

describe('isLaunchLink', () => {
  it('takes share links and other app links, not the dev launcher', () => {
    expect(isLaunchLink('badhabits://share?h=abc')).toBe(true);
    expect(isLaunchLink('badhabits:///share?h=abc')).toBe(true);
    expect(isLaunchLink('badhabits://recap/2026')).toBe(true);
    expect(isLaunchLink('badhabits://expo-development-client/?url=x')).toBe(false);
    expect(isLaunchLink('exp+bad-habits://expo-development-client/?url=x')).toBe(false);
    expect(isLaunchLink('https://example.com/share')).toBe(false);
  });
});
