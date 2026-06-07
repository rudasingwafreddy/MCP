import { useEffect, useMemo, useState } from "react";

export function getRemainingMs(expiresAt: string | null) {
  if (!expiresAt) return 0;
  return Math.max(0, new Date(expiresAt).getTime() - Date.now());
}

export function formatRemaining(ms: number) {
  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function useCountdown(expiresAt: string | null) {
  const [remainingMs, setRemainingMs] = useState(() => getRemainingMs(expiresAt));

  useEffect(() => {
    setRemainingMs(getRemainingMs(expiresAt));
    const timer = window.setInterval(() => {
      setRemainingMs(getRemainingMs(expiresAt));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [expiresAt]);

  return useMemo(
    () => ({
      remainingMs,
      formatted: formatRemaining(remainingMs),
      expired: Boolean(expiresAt) && remainingMs === 0
    }),
    [expiresAt, remainingMs]
  );
}
