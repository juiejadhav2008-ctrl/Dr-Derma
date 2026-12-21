import { File } from 'expo-file-system';
import { ApiError, endsSession, fallbackForStatus, messageFromBody } from './errors';
import type {
  AdminTotals,
  ChatReply,
  Feedback,
  ProfileUpdate,
  Routine,
  ScanDetail,
  ScanSummary,
  Session,
  User,
} from './types';

export const SERVER = 'https://drderma.vercel.app';

// The server sleeps when nobody uses it. The first request then also waits for it to start,
// so every limit here has to be longer than that start, not just longer than a normal answer.
const DEFAULT_TIMEOUT = 60_000;
const ACCOUNT_TIMEOUT = 90_000;
const ANALYSE_TIMEOUT = 150_000;
const CHAT_TIMEOUT = 60_000;

let token: string | null = null;
let onSessionEnded: () => void = () => {};

export const setToken = (value: string | null) => {
  token = value;
};
export const setSessionEndedHandler = (handler: () => void) => {
  onSessionEnded = handler;
};

interface Options {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  json?: unknown;
  form?: FormData;
  signedIn?: boolean;
  /** This endpoint answers 401 for a wrong password, which must not sign the user out. */
  passwordCheck?: boolean;
  timeout?: number;
  signal?: AbortSignal;
}

async function send(path: string, options: Options = {}): Promise<Response> {
  const { method = 'GET', json, form, signedIn = true, passwordCheck, timeout = DEFAULT_TIMEOUT, signal } = options;
  const usedToken = signedIn ? token : null;
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeout);
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel);

  let response: Response;
  try {
    response = await fetch(`${SERVER}/api${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(json === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(usedToken ? { Authorization: `Bearer ${usedToken}` } : {}),
      },
      body: form ?? (json === undefined ? undefined : JSON.stringify(json)),
      signal: controller.signal,
    });
    if (response.ok) return response;
  } catch {
    if (timedOut) throw new ApiError('The server did not answer in time. Please try again in a moment.', 'timeout');
    throw new ApiError('No connection to Dr.Derma. Check your internet and try again.', 'offline');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }

  const { status } = response;
  if (endsSession(status, { signedIn, passwordCheck })) {
    // Ignore late answers to a login that has already been replaced
    if (usedToken === token) onSessionEnded();
    throw new ApiError('Please sign in again.', 'signed-out', status);
  }
  const body: unknown = await response.json().catch(() => null);
  throw new ApiError(messageFromBody(body, fallbackForStatus(status)), 'http', status);
}

const get = async <T>(path: string, options?: Options): Promise<T> => (await send(path, options)).json() as Promise<T>;

export type PhotoField = 'front' | 'left_profile' | 'right_profile' | 'hairline' | 'top_scalp';

export const api = {
  /** Starts a sleeping server while the user is still reading or typing. A failure is harmless. */
  wake: () => send('/health', { signedIn: false, timeout: ACCOUNT_TIMEOUT }).then(() => {}, () => {}),

  // Signing in
  login: (username_or_email: string, password: string) =>
    get<Session>('/auth/login', { method: 'POST', json: { username_or_email, password }, signedIn: false, timeout: ACCOUNT_TIMEOUT }),
  register: (details: { username: string; email: string; password: string } & ProfileUpdate) =>
    get<Session>('/auth/register', { method: 'POST', json: details, signedIn: false, timeout: ACCOUNT_TIMEOUT }),
  authConfig: () => get<{ password_reset_enabled: boolean }>('/auth/config', { signedIn: false }),
  forgotPassword: (email: string) =>
    get<{ message: string }>('/auth/forgot-password', { method: 'POST', json: { email }, signedIn: false, timeout: ACCOUNT_TIMEOUT }),
  resetPassword: (code: string, new_password: string) =>
    get<{ message: string }>('/auth/reset-password', { method: 'POST', json: { token: code, new_password }, signedIn: false, timeout: ACCOUNT_TIMEOUT }),

  // Profile
  me: () => get<User>('/auth/me'),
  updateProfile: (changes: ProfileUpdate) => get<User>('/users/profile', { method: 'PUT', json: changes }),
  deleteAccount: (password: string, confirm_text: string) =>
    get<{ message: string }>('/users/profile', { method: 'DELETE', json: { password, confirm_text }, passwordCheck: true, timeout: ACCOUNT_TIMEOUT }),

  // Scans
  scans: () => get<ScanSummary[]>('/scans'),
  scan: (id: number) => get<ScanDetail>(`/scans/${id}`),
  /** Asks the server to load its face model early. A failure is harmless: the scan loads it instead. */
  warmUp: () => send('/scans/warmup', { method: 'POST' }).then(() => {}, () => {}),
  analyse: (photos: Partial<Record<PhotoField, string>>) => {
    const form = new FormData();
    for (const [field, uri] of Object.entries(photos)) {
      form.append(field, new File(uri) as unknown as Blob, `${field}.jpg`);
    }
    return get<ScanDetail>('/scans/analyze', { method: 'POST', form, timeout: ANALYSE_TIMEOUT });
  },
  demoScan: () => get<ScanDetail>('/scans/mock', { method: 'POST', timeout: ANALYSE_TIMEOUT }),
  deleteScan: (id: number) => get<{ message: string }>(`/scans/${id}`, { method: 'DELETE' }),
  deleteAllScans: () => get<{ message: string; deleted_count: number }>('/scans', { method: 'DELETE' }),

  // Care
  routine: () => get<Routine>('/recommendations/routine'),
  chat: (message: string, scan_id?: number, signal?: AbortSignal) =>
    get<ChatReply>('/chatbot/message', { method: 'POST', json: { message, scan_id }, timeout: CHAT_TIMEOUT, signal }),

  // Reports
  reportHtml: async (scanId: number) => (await send(`/reports/${scanId}/html`)).text(),
  scansCsv: async () => (await send('/reports/export/csv')).text(),

  // Feedback and admin
  sendFeedback: (rating: number, message: string) =>
    get<Feedback>('/admin/feedback', { method: 'POST', json: { rating, message } }),
  adminTotals: () => get<AdminTotals>('/admin/analytics'),
  adminUsers: () => get<User[]>('/admin/users'),
  adminFeedback: () => get<Feedback[]>('/admin/feedback'),
};

/** Photo links are signed and expire after an hour, so the cache is keyed by the path alone. */
export function photoSource(url: string | null | undefined): { uri: string; cacheKey: string } | null {
  if (!url) return null;
  if (!url.startsWith('/')) return { uri: url, cacheKey: url };
  return { uri: `${SERVER}${url}`, cacheKey: url.split('?', 1)[0]! };
}
