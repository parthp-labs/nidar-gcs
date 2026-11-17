import React from 'react';
import useGcsStore from '../hooks/useGcsStore.js';
import { formatElapsed } from '../utils/format.js';

/**
 * BottomBar — status bar at the bottom of the GCS.
 * Mirrors .bottom-bar from nidar_gcs.html with clean layout.
 */
export default function BottomBar() {
  const { telemetry, mission } = useGcsStore();

  const sysLabel =
    mission.state === 'ACTIVE'  ? 'MISSION ACTIVE'  :
    mission.state === 'COMPLETE'? 'MISSION COMPLETE' :
    mission.state === 'ABORTED' ? 'MISSION ABORTED'  :
    mission.state === 'FAILED'  ? 'MISSION FAILED'   :
    telemetry.armed             ? 'ARMED · MOTORS LIVE' :
                                  'DISARMED · SAFE';

  const elapsed = mission.state === 'ACTIVE' || mission.elapsed > 0
    ? `ELAPSED ${formatElapsed(mission.elapsed)}`
    : 'ELAPSED 00:00';

  return (
    <footer className="bottom-bar">
      <div className="bottom-left">
        <span className="bottom-live" id="readyBar">
          <i className="status-led green" />
          UI READY
        </span>
      </div>
      <div className="bottom-right">
        <span id="timerLabel">{elapsed}</span>
        <span id="sysBar">SYSTEM: {sysLabel}</span>
        <span>NIDAR GCS · v1.0</span>
      </div>
    </footer>
  );
}
