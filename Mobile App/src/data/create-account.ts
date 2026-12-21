import { ApiError, isConnectionProblem } from './errors';
import type { Session } from './types';

interface Steps {
  register: () => Promise<Session>;
  login: () => Promise<Session>;
  /** True when an earlier try ended without an answer, so the account may already exist. */
  triedBefore: boolean;
}

/**
 * If the answer gets lost, the server may still have created the account. Trying again would then only say
 * "already registered", so this signs in with the same details instead. The password has to match, which
 * means it can never open somebody else's account.
 */
export async function createAccount({ register, login, triedBefore }: Steps): Promise<Session> {
  try {
    return await register();
  } catch (error) {
    const maybeCreated = isConnectionProblem(error) || (triedBefore && error instanceof ApiError && error.status === 400);
    if (!maybeCreated) throw error;
    return login().catch(() => {
      throw error;
    });
  }
}
