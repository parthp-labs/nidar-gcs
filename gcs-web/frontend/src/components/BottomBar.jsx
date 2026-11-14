import React from 'react';
import useGcsStore from '../hooks/useGcsStore.js';
import { formatElapsed } from '../utils/format.js';

/**
 * BottomBar — status bar at the bottom of the GCS.
 * Mirrors .bottom-bar from nidar_gcs.html.
 */
export default function BottomBar() {
  const { config, connection, mission } = useGcsStore();
  const isLive = config.source === 'ws';
  const { linkState } = connection;

  const srcLabel = isLive ? 'LIVE BACKEND' : 'SIMULATION';

  const linkLabel =
    linkState === 'ok'   ? 'OK'   :
    linkState === 'lost' ? 'LOST' : 'NONE';

  const sysLabel =
    mission.state === 'ACTIVE'  ? 'MISSION ACTIVE'  :
    mission.state === 'COMPLETE'? 'MISSION COMPLETE' :
    mission.state === 'ABORTED' ? 'MISSION ABORTED'  :
    mission.state === 'FAILED'  ? 'MISSION FAILED'   :
    isLive                      ? (linkState === 'ok' ? 'LINK OK' : 'AWAITING LINK')
                                : 'SIM READY';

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
        <span id="srcBar">DATA: {srcLabel}</span>
        <span id="linkBar">LINK: {linkLabel}</span>
      </div>
      <div className="bottom-right">
        <span id="timerLabel">{elapsed}</span>
        <span id="sysBar">SYSTEM: {sysLabel}</span>
        <span>NIDAR GCS · v1.0</span>
      </div>
    </footer>
  );
}
