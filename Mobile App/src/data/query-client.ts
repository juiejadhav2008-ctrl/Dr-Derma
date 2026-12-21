import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { focusManager, onlineManager, QueryClient } from '@tanstack/react-query';
import * as Network from 'expo-network';
import { AppState } from 'react-native';
import { ApiError } from './errors';

export const SAVED_FOR = 1000 * 60 * 60 * 24 * 14;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: SAVED_FOR,
      // Retry dropped connections and server hiccups, but not answers such as "not found"
      retry: (count, error) =>
        count < 2 && error instanceof ApiError && (error.kind === 'offline' || (error.status ?? 0) >= 500),
    },
    mutations: { retry: false, networkMode: 'always' },
  },
});

/** Keeps the last loaded results on the phone, so they can be read without internet. */
export const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: 'saved.results', throttleTime: 1500 });

export async function clearSavedQueries() {
  queryClient.clear();
  await persister.removeClient();
}

onlineManager.setEventListener((setOnline) => {
  const apply = (state: Network.NetworkState) => setOnline(state.isConnected !== false);
  Network.getNetworkStateAsync().then(apply, () => {});
  const subscription = Network.addNetworkStateListener(apply);
  return () => subscription.remove();
});

AppState.addEventListener('change', (status) => focusManager.setFocused(status === 'active'));
