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
      const st = storeRef.current;
      st.tickElapsed();

      // Simulation-only step logic (mirrors the HTML simStep function)
      if (config.source === 'sim') {
        const elapsed = st.mission.elapsed;
        if (elapsed === 12) {
          st.setMissionState({ stage: 3 });
          st.addLog('Simulation: survivor search stage');
          st.showToast('Demo: survivor search stage');
        }
        if (elapsed === 35) {
          st.setMissionState({ stage: 4 });
          st.addLog('Simulation: return and exit stage');
          st.showToast('Demo: return and exit stage');
        }
        if (elapsed === 55) {
          st.setMissionState({
            state: 'COMPLETE',
            stateTitle: 'Simulation complete.',
            stateHelper: 'Simulated · no aircraft involved.',
          });
          st.setAlert('mission', 'ok', 'COMPLETE (SIM)');
          st.setAlert('ready', 'ok', 'MISSION COMPLETED');
          st.addLog('Simulation complete.');
          st.showToast('Simulation complete.');
        }
      }
    }, 1000);

    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.mission.state]);
}
