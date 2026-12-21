import { onlineManager, useMutation, useQuery } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { api } from './api';
import { queryClient } from './query-client';
import type { ScanDetail, ScanSummary } from './types';

const HALF_HOUR = 30 * 60_000;

export const useScans = () => useQuery({ queryKey: ['scans'], queryFn: api.scans });

// Photo links last one hour, so a scan is fetched again well before they expire
export const useScan = (id: number | undefined) =>
  useQuery({
    queryKey: ['scan', id],
    queryFn: () => api.scan(id!),
    enabled: id !== undefined && Number.isFinite(id),
    staleTime: HALF_HOUR,
  });

export const useRoutine = () => useQuery({ queryKey: ['routine'], queryFn: api.routine });

export const useAuthConfig = () =>
  useQuery({ queryKey: ['auth-config'], queryFn: api.authConfig, staleTime: HALF_HOUR });

export const useOnline = (): boolean =>
  useSyncExternalStore((notify) => onlineManager.subscribe(notify), () => onlineManager.isOnline());

/** Puts a new scan on screen at once and refreshes everything that depends on the latest scan. */
export function rememberScan(scan: ScanDetail) {
  queryClient.setQueryData(['scan', scan.id], scan);
  queryClient.setQueryData<ScanSummary[]>(['scans'], (old) => {
    const summary: ScanSummary = {
      id: scan.id,
      created_at: scan.created_at,
      skin_health_score: scan.skin_health_score,
      hair_health_score: scan.hair_health_score,
      image_front: scan.images.front,
      image_top_scalp: scan.images.top_scalp,
      media_available: true,
    };
    return [summary, ...(old ?? []).filter((s) => s.id !== scan.id)];
  });
  void queryClient.invalidateQueries({ queryKey: ['scans'] });
  void queryClient.invalidateQueries({ queryKey: ['routine'] });
}

export const useDeleteScan = () =>
  useMutation({
    mutationFn: api.deleteScan,
    onSuccess: (_, id) => {
      queryClient.setQueryData<ScanSummary[]>(['scans'], (old) => old?.filter((s) => s.id !== id));
      queryClient.removeQueries({ queryKey: ['scan', id] });
      void queryClient.invalidateQueries({ queryKey: ['scans'] });
      void queryClient.invalidateQueries({ queryKey: ['routine'] });
    },
  });

export const useDeleteAllScans = () =>
  useMutation({
    mutationFn: api.deleteAllScans,
    onSuccess: () => {
      queryClient.setQueryData<ScanSummary[]>(['scans'], []);
      queryClient.removeQueries({ queryKey: ['scan'] });
      void queryClient.invalidateQueries({ queryKey: ['routine'] });
    },
  });
