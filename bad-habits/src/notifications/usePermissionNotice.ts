import { useCallback, useEffect, useRef, useState } from 'react';
import { ensureNotificationPermission, hasNotificationPermission } from './permissions';

/**
 * Tracks whether notifications are blocked while a notification setting is on. `request()` asks
 * for permission (call it when the setting is switched on). `denied` drives a helper text; the
 * setting itself stays on so it works as soon as permission is given.
 */
export function usePermissionNotice(enabled: boolean): { denied: boolean; request(): void } {
  const [denied, setDenied] = useState(false);
  // While the system prompt is up, its answer wins over the passive check.
  const asking = useRef(false);

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    void hasNotificationPermission().then((ok) => {
      if (live && !asking.current) setDenied(!ok);
    });
    return () => {
      live = false;
    };
  }, [enabled]);

  const request = useCallback(() => {
    asking.current = true;
    void ensureNotificationPermission().then((ok) => {
      asking.current = false;
      setDenied(!ok);
    });
  }, []);

  return { denied: enabled && denied, request };
}
