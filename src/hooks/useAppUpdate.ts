import { useCallback, useRef, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

export const APP_VERSION = 'v1.1';

export type UpdateCheckStatus = 'idle' | 'checking' | 'ready' | 'up-to-date' | 'offline' | 'unsupported';

export function useAppUpdate() {
  const registrationRef = useRef<ServiceWorkerRegistration | undefined>(undefined);
  const [status, setStatus] = useState<UpdateCheckStatus>('idle');

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      registrationRef.current = registration;
    },
    onNeedRefresh() {
      setStatus('ready');
    },
  });

  const checkOrApplyUpdate = useCallback(async () => {
    if (needRefresh) {
      await updateServiceWorker(true);
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setStatus('offline');
      setTimeout(() => setStatus('idle'), 3000);
      return;
    }

    setStatus('checking');

    try {
      const reg =
        registrationRef.current ??
        (typeof navigator !== 'undefined' && 'serviceWorker' in navigator
          ? await navigator.serviceWorker.getRegistration()
          : undefined);

      if (!reg) {
        // Fallback outside SW context: force reload from server
        setStatus('up-to-date');
        window.location.reload();
        return;
      }

      registrationRef.current = reg;
      await reg.update();

      // Wait briefly to see if a new installing/waiting worker appeared
      await new Promise((resolve) => setTimeout(resolve, 600));

      if (reg.waiting) {
        setNeedRefresh(true);
        setStatus('ready');
        await updateServiceWorker(true);
        return;
      }

      if (reg.installing) {
        reg.installing.addEventListener('statechange', () => {
          if (reg.waiting) {
            setNeedRefresh(true);
            setStatus('ready');
          }
        });
        setStatus('ready');
        return;
      }

      setStatus('up-to-date');
      setTimeout(() => setStatus('idle'), 3000);
    } catch {
      setStatus('up-to-date');
      setTimeout(() => setStatus('idle'), 3000);
    }
  }, [needRefresh, setNeedRefresh, updateServiceWorker]);

  return {
    version: APP_VERSION,
    hasUpdateReady: needRefresh || status === 'ready',
    status,
    checkOrApplyUpdate,
  };
}
