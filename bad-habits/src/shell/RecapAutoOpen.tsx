import type { StoreApi } from 'zustand';
import type { Repository } from '@/data/repository';
import { useRecapAutoOpen } from '@/features/recap/useRecapAutoOpen';
import type { AppState } from '@/state/store';

/** Mount once the store has loaded: opens the closing year's review once at the turn of the year. */
export function RecapAutoOpen(p: { store: StoreApi<AppState>; repo: Repository }) {
  useRecapAutoOpen(p.store, p.repo);
  return null;
}
