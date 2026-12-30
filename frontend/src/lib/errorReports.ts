let send: ((error: unknown) => void) | undefined;

/** Reports crashes to Sentry when a DSN is set. Only the error and its place in the code are sent. */
export async function startErrorReports() {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn) return;
  const { captureException, init } = await import('@sentry/browser');
  init({
    dsn,
    release: __RELEASE__,
    // All of these are on unless turned off.
    dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
    // Addresses, clicks and typed text can hold personal data or a password link.
    maxBreadcrumbs: 0,
    beforeSend: (event) => ({ ...event, request: undefined, user: undefined, extra: undefined }),
  });
  send = captureException;
}

export const reportError = (error: unknown) => send?.(error);
