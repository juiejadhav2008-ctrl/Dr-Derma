import { useRouter as useExpoRouter } from 'expo-router';
import { useMemo } from 'react';

type Router = ReturnType<typeof useExpoRouter>;

const REPEAT_GAP = 700;
let last = { at: 0, href: '' };

/** Opening the same screen again this soon is a double tap, not a wish for two copies of it. */
function once(href: unknown): boolean {
  const key = JSON.stringify(href);
  const now = Date.now();
  if (key === last.href && now - last.at < REPEAT_GAP) return false;
  last = { at: now, href: key };
  return true;
}

/** Expo Router's router, except that a double tap opens a screen only once. */
export function useRouter(): Router {
  const router = useExpoRouter();
  return useMemo(
    () => ({
      ...router,
      push: ((href, options) => once(href) && router.push(href, options)) as Router['push'],
      navigate: ((href, options) => once(href) && router.navigate(href, options)) as Router['navigate'],
    }),
    [router]
  );
}
