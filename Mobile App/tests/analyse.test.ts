import { analyseOnce } from '@/data/analyse';
import { ApiError } from '@/data/errors';
import type { ScanDetail, ScanSummary } from '@/data/types';

jest.mock('@/data/api', () => ({ api: {} }));
jest.mock('@/data/query-client', () => ({ queryClient: {} }));

const scan = { id: 8 } as ScanDetail;
const timeout = new ApiError('slow', 'timeout');
const list = (...ids: number[]) => jest.fn(async () => ids.map((id) => ({ id }) as ScanSummary));
const open = jest.fn(async (id: number) => ({ id }) as ScanDetail);
const pauses = [0, 0];

it('returns the result of a normal scan', async () => {
  const send = jest.fn(async () => scan);
  await expect(analyseOnce({ send, list: list(), open, newestId: 7, pauses })).resolves.toBe(scan);
});

it('finds the finished scan after a timeout, without sending twice', async () => {
  const send = jest.fn(async () => Promise.reject(timeout));
  await expect(analyseOnce({ send, list: list(8, 7), open, newestId: 7, pauses })).resolves.toEqual({ id: 8 });
  expect(send).toHaveBeenCalledTimes(1);
});

it('reports the problem when no new scan appears', async () => {
  const send = jest.fn(async () => Promise.reject(timeout));
  await expect(analyseOnce({ send, list: list(7), open, newestId: 7, pauses })).rejects.toBe(timeout);
  expect(send).toHaveBeenCalledTimes(1);
});

it('does not mistake an old scan for the new one when the list was never loaded', async () => {
  const look = list(7);
  await expect(analyseOnce({ send: async () => Promise.reject(timeout), list: look, open, newestId: undefined, pauses })).rejects.toBe(timeout);
  expect(look).not.toHaveBeenCalled();
});

it('passes on "no face found" at once', async () => {
  const noFace = new ApiError('No face was found', 'http', 422);
  const look = list(8);
  await expect(analyseOnce({ send: async () => Promise.reject(noFace), list: look, open, newestId: 7, pauses })).rejects.toBe(noFace);
  expect(look).not.toHaveBeenCalled();
});
