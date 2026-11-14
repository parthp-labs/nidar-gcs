/**
 * useStaleness — monitors lastDataTs and sets the stale flag
 * when no data has been received for staleTimeoutMs.
 */

import { useEffect } from 'react';
import useGcsStore from './useGcsStore.js';

export default function useStaleness() {
  const { config, connection, setStale } = useGcsStore();

  useEffect(() => {
    if (config.source !== 'ws') return;

    const id = setInterval(() => {
      const { lastDataTs } = connection;
      if (lastDataTs && Date.now() - lastDataTs > config.staleTimeoutMs) {
        setStale(true);
      }
    }, 1000);

    return () => clearInterval(id);
    // Re-subscribe when ws state changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.source, config.staleTimeoutMs, connection.wsState]);
}
