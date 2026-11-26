import type { ISODate } from '@/domain/types';
import type { Repository } from '@/data/repository';
import { handleNotificationAction } from './actions';
import { ACTION_FOR } from './plan';

/** The parts of an expo-notifications response this app reads. */
export interface ResponseLike {
  actionIdentifier: string;
  notification: {
    date: number;
    request: { identifier: string; content: { data?: Record<string, unknown> | null } };
  };
}

export type ResponseOutcome =
  | { kind: 'logged' }
  | { kind: 'ignored' }
  | { kind: 'duplicate' }
  | { kind: 'open'; url: string | null };

export const HANDLED_KEY = 'notifications.handled';
const HANDLED_LIMIT = 20;
const ACTIONS = new Set<string>(Object.values(ACTION_FOR));

/** True for the log buttons ('done', '+1'); false for a plain tap on the notification. */
export const isLogAction = (actionIdentifier: string): boolean => ACTIONS.has(actionIdentifier);

const keyOf = (r: ResponseLike): string =>
  `${r.notification.request.identifier}|${r.actionIdentifier}|${r.notification.date}`;

/**
 * Handles a notification response once: a log action writes a log, a plain tap says where to go.
 * The same delivery can arrive twice (the foreground listener and the Android background task,
 * or the launch response replayed after a cold start), so handled responses are remembered. A
 * response is remembered only after it was handled, so a failed write can be retried.
 */
export function handleResponse(r: ResponseLike, repo: Repository, today: ISODate): ResponseOutcome {
  const key = keyOf(r);
  const handled = repo.getSetting<string[]>(HANDLED_KEY) ?? [];
  if (handled.includes(key)) return { kind: 'duplicate' };
  const outcome = outcomeOf(r, repo, today);
  repo.setSetting(HANDLED_KEY, [...handled, key].slice(-HANDLED_LIMIT));
  return outcome;
}

function outcomeOf(r: ResponseLike, repo: Repository, today: ISODate): ResponseOutcome {
  const data = r.notification.request.content.data ?? {};
  if (!isLogAction(r.actionIdentifier)) {
    return { kind: 'open', url: typeof data.url === 'string' ? data.url : null };
  }
  if (typeof data.habitId !== 'string') return { kind: 'ignored' };
  const result = handleNotificationAction({
    actionId: r.actionIdentifier,
    habitId: data.habitId,
    repo,
    today,
  });
  return { kind: result };
}
