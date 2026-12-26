import { useEffect, useState } from 'react';
import { request, boot, season } from './api';
export function useQuery(
  action: string,
  params: any = {},
  directory = false,
  version = 0,
  enabled = true,
) {
  const key = JSON.stringify(params);
  const identity = JSON.stringify([
    action,
    key,
    directory,
    enabled,
    season,
    boot.user?.id || boot.user?.role,
  ]);
  const [state, set] = useState<any>({
    identity: '',
    data: null,
    error: '',
    loading: true,
    version,
  });
  useEffect(() => {
    const ctrl = new AbortController();
    if (!enabled) {
      set({ identity, data: null, error: '', loading: false, version });
      return () => ctrl.abort();
    }
    set((old: any) =>
      old.identity === identity && old.data !== null
        ? { ...old, error: '', refreshError: '', refreshing: true, version }
        : { identity, data: null, error: '', loading: true, version },
    );
    request(action, undefined, JSON.parse(key), directory, ctrl.signal)
      .then((data) => {
        if (!ctrl.signal.aborted)
          set({ identity, data, error: '', loading: false, refreshing: false, version });
      })
      .catch((e) => {
        if (!ctrl.signal.aborted)
          set((old: any) =>
            old.identity === identity && old.data !== null
              ? { ...old, refreshing: false, refreshError: e.message, version }
              : { identity, data: null, error: e.message, loading: false, version },
          );
      });
    return () => ctrl.abort();
  }, [identity, version]);
  if (!enabled) return { data: null, error: '', loading: false, refreshing: false };
  if (state.identity !== identity)
    return { data: null, error: '', loading: true, refreshing: false };
  return {
    ...state,
    refreshing: !!state.refreshing || (state.data !== null && state.version !== version),
  };
}

export function useDebounce(value: any) {
  const [debounced, set] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => set(value), 350);
    return () => clearTimeout(t);
  }, [value]);
  return debounced;
}
