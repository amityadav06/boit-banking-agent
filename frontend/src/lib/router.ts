/**
 * Minimal client-side routing on the History API: the landing page at `/` and the case
 * reviewer at `/app`. Two routes do not justify a router dependency.
 */
import { useSyncExternalStore } from 'react';

export type Route = 'landing' | 'app';

export const APP_PATH = '/app';
const NAVIGATE_EVENT = 'app:navigate';

/** Which page a URL path shows. `/app` and anything below it is the reviewer. */
export const routeFor = (pathname: string): Route => (pathname === APP_PATH || pathname.startsWith(`${APP_PATH}/`) ? 'app' : 'landing');

const subscribe = (onChange: () => void) => {
  window.addEventListener('popstate', onChange);
  window.addEventListener(NAVIGATE_EVENT, onChange);
  return () => {
    window.removeEventListener('popstate', onChange);
    window.removeEventListener(NAVIGATE_EVENT, onChange);
  };
};

/** The current route; re-renders on navigation and on browser back/forward. */
export const useRoute = (): Route => useSyncExternalStore(subscribe, () => routeFor(window.location.pathname));

/** Go to a path without reloading the page, starting at the top. */
export function navigate(path: string): void {
  if (path === window.location.pathname) return;
  window.history.pushState(null, '', path);
  window.scrollTo(0, 0);
  window.dispatchEvent(new Event(NAVIGATE_EVENT));
}
