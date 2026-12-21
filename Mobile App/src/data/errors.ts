export type ErrorKind = 'offline' | 'timeout' | 'signed-out' | 'http';

/** Every failed request becomes one of these, with a message that is safe to show. */
export class ApiError extends Error {
  readonly kind: ErrorKind;
  readonly status: number | undefined;

  constructor(message: string, kind: ErrorKind, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
  }
}

interface FieldError {
  loc?: (string | number)[];
  msg?: string;
}

const FIELD_NAMES: Record<string, string> = {
  username_or_email: 'Username or email',
  new_password: 'New password',
  confirm_text: 'Confirmation',
  medical_history: 'Medical history',
};

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

// Clearer wording for the server's replies that people see most often
const KINDER: Record<string, string> = {
  'Username or email already registered': 'This username or email already has an account. Sign in instead, or choose another.',
  'Incorrect username/email or password': 'That username, email or password is not right. Please check and try again.',
  'Incorrect password. Account deletion aborted.': 'That password is not right, so nothing was deleted.',
};

/** The server sends a plain string for app errors and a list of { loc, msg } for invalid fields. */
export function messageFromBody(body: unknown, fallback: string): string {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (typeof detail === 'string' && detail) return KINDER[detail] ?? detail;
  if (Array.isArray(detail) && detail.length > 0) {
    return (detail as FieldError[])
      .map(({ loc, msg }) => {
        const field = String(loc?.[loc.length - 1] ?? '');
        const text = String(msg ?? 'is not valid').replace(/^Value error, /, '');
        if (!field) return text;
        return `${FIELD_NAMES[field] ?? capitalise(field.replace(/_/g, ' '))}: ${text}`;
      })
      .join('. ');
  }
  return fallback;
}

/** What to tell the user for an HTTP status, when the server gave no usable message. */
export function fallbackForStatus(status: number): string {
  if (status === 413) return 'These photos are too large to send. Please use fewer or smaller photos.';
  if (status === 429) return 'Too many requests. Please wait a minute and try again.';
  if (status >= 500) return 'The server had a problem. Please try again in a moment.';
  return 'Something went wrong. Please try again.';
}

/**
 * A 401 ends the session only when it answers a request that used the saved login.
 * Signing in and deleting the account also answer 401, but there it means "wrong password".
 */
export function endsSession(status: number, request: { signedIn: boolean; passwordCheck?: boolean }): boolean {
  return status === 401 && request.signedIn && !request.passwordCheck;
}

export const messageOf = (error: unknown): string =>
  error instanceof ApiError ? error.message : 'Something went wrong. Please try again.';

export const isConnectionProblem = (error: unknown): boolean =>
  error instanceof ApiError && (error.kind === 'offline' || error.kind === 'timeout');
