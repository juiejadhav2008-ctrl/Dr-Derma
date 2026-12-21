import { api, type PhotoField } from './api';
import { isConnectionProblem } from './errors';
import { queryClient } from './query-client';
import type { ScanDetail, ScanSummary } from './types';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

interface Steps {
  send: () => Promise<ScanDetail>;
  list: () => Promise<ScanSummary[]>;
  open: (id: number) => Promise<ScanDetail>;
  /** The newest scan known before sending, or undefined when the list was never loaded. */
  newestId: number | undefined;
  pauses?: number[];
}

/**
 * Sends the photos exactly once. If the connection drops while waiting, the server may still have finished,
 * so this looks for a new scan instead of sending again, which could create a duplicate.
 */
// About a minute in all, because a phone can take a while to reconnect
export async function analyseOnce({ send, list, open, newestId, pauses = [2000, 4000, 6000, 10_000, 15_000, 20_000] }: Steps): Promise<ScanDetail> {
  try {
    return await send();
  } catch (error) {
    if (!isConnectionProblem(error) || newestId === undefined) throw error;
    for (const pause of pauses) {
      await wait(pause);
      const scans = await list().catch(() => null);
      const found = scans?.find((scan) => scan.id > newestId);
      if (found) return open(found.id);
    }
    throw error;
  }
}

export async function analysePhotos(photos: Partial<Record<PhotoField, string>>): Promise<ScanDetail> {
  const known =
    queryClient.getQueryData<ScanSummary[]>(['scans']) ??
    (await queryClient.fetchQuery({ queryKey: ['scans'], queryFn: api.scans }).catch(() => undefined));
  return analyseOnce({
    send: () => api.analyse(photos),
    list: api.scans,
    open: api.scan,
    newestId: known ? Math.max(0, ...known.map((scan) => scan.id)) : undefined,
  });
}
