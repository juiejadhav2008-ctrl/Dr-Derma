import { createAccount } from '@/data/create-account';
import { ApiError } from '@/data/errors';
import type { Session } from '@/data/types';

const session = { access_token: 'token' } as Session;
const timeout = new ApiError('slow', 'timeout');
const taken = new ApiError('Username or email already registered', 'http', 400);
const wrongPassword = new ApiError('Incorrect username/email or password', 'http', 401);
const fails = (error: ApiError) => jest.fn(async (): Promise<Session> => Promise.reject(error));
const works = () => jest.fn(async () => session);

it('creates the account without signing in separately', async () => {
  const login = works();
  await expect(createAccount({ register: works(), login, triedBefore: false })).resolves.toBe(session);
  expect(login).not.toHaveBeenCalled();
});

it('signs in when the account was created but the answer got lost', async () => {
  const register = fails(timeout);
  await expect(createAccount({ register, login: works(), triedBefore: false })).resolves.toBe(session);
  expect(register).toHaveBeenCalledTimes(1);
});

it('shows the first problem when the account was not created', async () => {
  await expect(createAccount({ register: fails(timeout), login: fails(wrongPassword), triedBefore: false })).rejects.toBe(timeout);
});

it('signs in on the next try when the server finished after the app stopped waiting', async () => {
  await expect(createAccount({ register: fails(taken), login: works(), triedBefore: true })).resolves.toBe(session);
});

it('reports a taken name at once on a first try', async () => {
  const login = works();
  await expect(createAccount({ register: fails(taken), login, triedBefore: false })).rejects.toBe(taken);
  expect(login).not.toHaveBeenCalled();
});

it('reports a taken name when it belongs to somebody else', async () => {
  await expect(createAccount({ register: fails(taken), login: fails(wrongPassword), triedBefore: true })).rejects.toBe(taken);
});
