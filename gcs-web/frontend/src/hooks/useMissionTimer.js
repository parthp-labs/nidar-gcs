/**
 * useMissionTimer — increments mission.elapsed every second while ACTIVE.
 * Also drives the simulation step logic when source === 'sim'.
 */

import { useEffect, useRef } from 'react';
import useGcsStore from './useGcsStore.js';

export default function useMissionTimer() {
  const store = useGcsStore();
  const storeRef = useRef(store);
  storeRef.current = store;

  useEffect(() => {
    const { mission, config } = storeRef.current;
    if (mission.state !== 'ACTIVE') return;

    const id = setInterval(() => {
      storeRef.current.tickElapsed();
    }, 1000);

    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.mission.state]);
}
