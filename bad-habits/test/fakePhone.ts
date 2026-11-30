import * as Notifications from 'expo-notifications';

const mocked = jest.mocked(Notifications);

export type FakeRequest = { trigger: Record<string, unknown>; content?: object };

/** The trigger Android reads back for the one given to `scheduleNotificationAsync`. */
export function asRead(trigger: unknown): Record<string, unknown> {
  const { date, ...rest } = trigger as { date?: Date };
  return date ? { ...rest, repeats: false, value: date.getTime() } : rest;
}

/**
 * Puts the expo-notifications mocks on a fake phone and returns what it would fire, by identifier:
 * an entry survives until it is cancelled or scheduled again.
 */
export function installFakePhone(): Map<string, FakeRequest> {
  const phone = new Map<string, FakeRequest>();
  mocked.setNotificationChannelAsync.mockResolvedValue(null);
  mocked.getAllScheduledNotificationsAsync.mockImplementation(async () =>
    [...phone].map(
      ([identifier, request]) =>
        ({ identifier, ...request }) as unknown as Notifications.NotificationRequest,
    ),
  );
  mocked.cancelScheduledNotificationAsync.mockImplementation(async (id) => {
    phone.delete(id);
  });
  mocked.cancelAllScheduledNotificationsAsync.mockImplementation(async () => {
    phone.clear();
  });
  mocked.scheduleNotificationAsync.mockImplementation(async (req) => {
    phone.set(req.identifier ?? '', { trigger: asRead(req.trigger), content: req.content });
    return req.identifier ?? '';
  });
  return phone;
}
