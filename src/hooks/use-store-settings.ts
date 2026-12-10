'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { StoreSettings } from '@/lib/types';

export function useStoreSettings(initialSettings: StoreSettings | null) {
  const [settings, setSettings] = useState(initialSettings);
  const [error, setError] = useState(false);
  const request = useRef<AbortController | null>(null);
  const reload = useCallback(async () => {
    if (request.current || document.visibilityState !== 'visible') return;
    const controller = new AbortController();
    request.current = controller;
    setError(false);
    try {
      const response = await fetch('/api/settings', { cache: 'no-store', signal: controller.signal });
      if (!response.ok) throw new Error('settings');
      setSettings(await response.json());
    } catch {
      if (!controller.signal.aborted) {
        setSettings(null);
        setError(true);
      }
    } finally {
      if (request.current === controller) request.current = null;
    }
  }, []);

  useEffect(() => {
    if (!initialSettings) void reload();
    document.addEventListener('visibilitychange', reload);
    return () => {
      request.current?.abort();
      request.current = null;
      document.removeEventListener('visibilitychange', reload);
    };
  }, [initialSettings, reload]);

  return { settings, error, reload };
}
