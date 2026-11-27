import type { StoreApi } from 'zustand';
import type { Repository } from '@/data/repository';
import { useNotifications } from '@/notifications/useNotifications';
import type { AppState } from '@/state/store';

/** Mount once the store has loaded: keeps notifications scheduled and handles their taps. */
export function NotificationsBridge(p: { store: StoreApi<AppState>; repo: Repository }) {
  useNotifications(p.store, p.repo);
  return null;
}
