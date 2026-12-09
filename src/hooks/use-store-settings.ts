"use client";

import { useEffect, useState } from 'react';
import type { StoreSettings } from '@/lib/types';

/** Current fees from /api/settings (set by the admin). null while loading or on error. */
export function useStoreSettings() {
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/settings')
      .then((res) => {
        if (!res.ok) throw new Error('settings');
        return res.json();
      })
      .then((data: StoreSettings) => !cancelled && setSettings(data))
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, []);

  return { settings, error };
}
