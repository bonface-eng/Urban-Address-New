'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';

const IDLE_LIMIT_MS = 30 * 60 * 1000;

export function IdleShiftGuard() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!pathname.startsWith('/pos/')) return;

    let timeout: ReturnType<typeof setTimeout> | undefined;
    let redirected = false;

    const lockForIdle = () => {
      if (redirected) return;
      redirected = true;
      const destination = '/begin-shift?reason=idle';
      router.replace(destination);
    };

    const reset = () => {
      if (redirected || document.visibilityState === 'hidden') return;
      if (timeout) clearTimeout(timeout);
      timeout = setTimeout(lockForIdle, IDLE_LIMIT_MS);
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') reset();
    };

    const events: Array<keyof WindowEventMap> = ['pointerdown', 'pointermove', 'keydown', 'touchstart', 'wheel'];
    events.forEach((event) => window.addEventListener(event, reset, { passive: true }));
    document.addEventListener('visibilitychange', onVisibility);
    reset();

    return () => {
      if (timeout) clearTimeout(timeout);
      events.forEach((event) => window.removeEventListener(event, reset));
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [pathname, router]);

  return null;
}
