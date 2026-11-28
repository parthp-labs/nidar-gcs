/**
 * useMissionTimer — local timer tick fallback when source !== 'ws' or during SIM testing.
 * The GCS primarily displays the timer values received from the drone (onboard timer).
 */

import { useEffect, useRef } from 'react';
import useGcsStore from './useGcsStore.js';

export default function useMissionTimer() {
  const store = useGcsStore();
  const storeRef = useRef(store);
  storeRef.current = store;

  useEffect(() => {
    const { mission, config } = storeRef.current;
    // Only run local clock fallback when active in non-live mode
    if (mission.state !== 'ACTIVE' || config.source === 'ws') return;

    const id = setInterval(() => {
      storeRef.current.tickElapsed();
    }, 1000);

    return () => clearInterval(id);
  }, [store.mission.state, store.config.source]);
}

