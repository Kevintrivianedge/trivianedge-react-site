import { useCallback, useEffect, useRef } from 'react';

/**
 * Cloudflare Turnstile (free bot check) for the public forms and the chat.
 *
 * The widget only renders when VITE_TURNSTILE_SITE_KEY is set at build time.
 * Without it every hook call is a no-op and forms submit exactly as before;
 * the Worker skips its side of the check while TURNSTILE_SECRET_KEY is unset.
 */
export const TURNSTILE_SITE_KEY: string = (import.meta.env?.VITE_TURNSTILE_SITE_KEY as string | undefined) ?? '';

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

type TurnstileApi = {
  render: (container: HTMLElement, options: Record<string, unknown>) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let scriptPromise: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('Turnstile missing')));
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error('Turnstile script failed to load'));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

export type TurnstileHandle = {
  /** True when a site key is configured and the widget is in use. */
  enabled: boolean;
  /** Attach to an empty <div>; the widget renders into it (only when a challenge is needed). */
  containerRef: React.RefObject<HTMLDivElement>;
  /** Resolves with a token, waiting briefly for one if the check is still running. '' when disabled or unavailable. */
  getToken: (timeoutMs?: number) => Promise<string>;
  /** Tokens are single-use: call after every request, to fetch a fresh token (no-op if none was used). */
  reset: () => void;
};

/**
 * @param action  Label shown in the Turnstile analytics (e.g. "inquiry").
 * @param active  Pass false to hold off loading Cloudflare's script until the
 *                visitor starts using the form, so pages stay fast.
 */
export function useTurnstile(action: string, active = true): TurnstileHandle {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const tokenRef = useRef('');
  const waitersRef = useRef<Array<(token: string) => void>>([]);
  // True once the current token has been given out (and so may have been spent).
  const handedOutRef = useRef(false);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !active || !containerRef.current) return undefined;
    let cancelled = false;
    const deliver = (token: string) => {
      tokenRef.current = token;
      const waiters = waitersRef.current;
      waitersRef.current = [];
      waiters.forEach(resolve => resolve(token));
    };

    loadTurnstile()
      .then((api) => {
        if (cancelled || !containerRef.current) return;
        widgetIdRef.current = api.render(containerRef.current, {
          sitekey: TURNSTILE_SITE_KEY,
          action,
          // Stays invisible for most visitors; only shows when Cloudflare wants a click.
          appearance: 'interaction-only',
          callback: (token: string) => deliver(token),
          'expired-callback': () => { tokenRef.current = ''; },
          'error-callback': () => { tokenRef.current = ''; },
        });
      })
      .catch((error) => {
        // The server makes the final call; a blocked script just means no token.
        console.warn('[Turnstile] not available:', error);
      });

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        try { window.turnstile.remove(widgetIdRef.current); } catch { /* already gone */ }
      }
      widgetIdRef.current = null;
    };
  }, [action, active]);

  const getToken = useCallback((timeoutMs = 10_000): Promise<string> => {
    if (!TURNSTILE_SITE_KEY) return Promise.resolve('');
    if (tokenRef.current) {
      handedOutRef.current = true;
      return Promise.resolve(tokenRef.current);
    }
    return new Promise<string>((resolve) => {
      const timer = setTimeout(() => {
        waitersRef.current = waitersRef.current.filter(w => w !== finish);
        resolve('');
      }, timeoutMs);
      const finish = (token: string) => {
        clearTimeout(timer);
        handedOutRef.current = true;
        resolve(token);
      };
      waitersRef.current.push(finish);
    });
  }, []);

  const reset = useCallback(() => {
    // Leave a challenge the visitor is still working on alone.
    if (!handedOutRef.current) return;
    handedOutRef.current = false;
    tokenRef.current = '';
    if (widgetIdRef.current && window.turnstile) {
      try { window.turnstile.reset(widgetIdRef.current); } catch { /* widget removed */ }
    }
  }, []);

  return { enabled: Boolean(TURNSTILE_SITE_KEY), containerRef, getToken, reset };
}
