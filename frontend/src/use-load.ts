import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { useSession } from '@/session';

/**
 * Loads data each time the screen is shown, so it is fresh after an edit.
 * Pass a `load` that keeps its identity, such as one from `useCallback`.
 */
export function useLoad<T>(load: (token: string) => Promise<T>) {
  const { withToken } = useSession();
  const isFocused = useIsFocused();
  const [data, setData] = useState<T>();
  const [error, setError] = useState<string>();

  const reload = useCallback(
    () =>
      withToken(load).then(
        (loaded) => {
          setData(loaded);
          setError(undefined);
        },
        (e: Error) => setError(e.message),
      ),
    [load, withToken],
  );

  // Not useFocusEffect: it doesn't run on the first screen after logging in again.
  useEffect(() => {
    if (isFocused) reload();
  }, [isFocused, reload]);

  return { data, error, reload };
}
