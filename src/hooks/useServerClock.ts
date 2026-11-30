import { useCallback, useEffect, useState } from 'react';
import { onValue, ref } from 'firebase/database';
import { db } from '../lib/firebase';

export function useServerClock() {
  const [offsetMs, setOffsetMs] = useState<number>(0);

  useEffect(() => {
    if (!db) return;
    const offsetRef = ref(db, '.info/serverTimeOffset');
    const unsub = onValue(offsetRef, (snap) => {
      const val = snap.val();
      if (typeof val === 'number' && Number.isFinite(val)) {
        setOffsetMs(val);
      }
    });
    return () => unsub();
  }, []);

  const getServerNow = useCallback(() => Date.now() + offsetMs, [offsetMs]);

  return { offsetMs, getServerNow };
}

export function useCountdown(
  timerEndsAt: number | undefined,
  timerDurationSec: number | undefined,
  offsetMs: number,
  active: boolean
) {
  const [nowMs, setNowMs] = useState(() => Date.now() + offsetMs);

  useEffect(() => {
    if (!active || !timerEndsAt) return;
    setNowMs(Date.now() + offsetMs);
    const interval = window.setInterval(() => {
      setNowMs(Date.now() + offsetMs);
    }, 100);
    return () => window.clearInterval(interval);
  }, [active, timerEndsAt, offsetMs]);

  const totalMs = Math.max(1000, (timerDurationSec ?? 15) * 1000);
  const remainingMs = active && timerEndsAt ? Math.max(0, timerEndsAt - nowMs) : 0;
  const remainingSec = Math.ceil(remainingMs / 1000);
  const progress = active && timerEndsAt ? Math.max(0, Math.min(1, remainingMs / totalMs)) : 0;
  const isExpired = active && Boolean(timerEndsAt) && remainingMs <= 0;

  return { remainingMs, remainingSec, progress, isExpired };
}
