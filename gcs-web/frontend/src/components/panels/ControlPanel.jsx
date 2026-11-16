import React, { useState } from 'react';
import useGcsStore from '../../hooks/useGcsStore.js';
import ConfigDialog from '../ui/ConfigDialog.jsx';

const MARKER_COLOR = {
  ACTIVE:   '#48B779',
  COMPLETE: '#48B779',
  PENDING:  '#E6AD43',
  ABORTED:  '#D94A4A',
  ABORTING: '#E6AD43',
  FAILED:   '#D94A4A',
  READY:    '#9AA6B2',
};

/**
 * ControlPanel — mission control buttons, state display, source selector.
 */
export default function ControlPanel() {
  const store = useGcsStore();
  const { config, connection, mission, telemetry, addLog, showToast, setConfig, setAlert, setMissionState, resetTelemetry } = store;
  const [cfgOpen, setCfgOpen] = useState(false);

  const isLive = config.source === 'ws';
  const isActive = mission.state === 'ACTIVE';

  // ── Start mission ─────────────────────────────────────────────────────────
  function startMission() {
    if (isActive) return;
    showToast('Start Mission: Command interface not yet implemented');
    addLog('Start Mission not sent: command interface not yet implemented', 'WARN');
  }

  // ── Abort mission ─────────────────────────────────────────────────────────
  function abortMission() {
    showToast('Abort: Command interface not yet implemented');
    addLog('Abort not sent: command interface not yet implemented', 'WARN');
  }

  // ── Derived display ───────────────────────────────────────────────────────
  const statusTag =
    mission.state === 'ACTIVE'   ? 'ACTIVE'   :
    mission.state === 'COMPLETE' ? 'COMPLETE' :
    mission.state === 'ABORTED'  ? 'ABORTED'  :
    mission.state === 'FAILED'   ? 'FAILED'   :
    mission.state === 'PENDING'  ? 'PENDING'  :
    mission.state === 'ABORTING' ? 'ABORTING' :
                                   'READY';

  const markerColor = MARKER_COLOR[statusTag] ?? '#9AA6B2';

  const connText =
    connection.linkState === 'ok'   ? 'Connected to backend · UAV-01' :
    connection.linkState === 'lost' ? 'Link lost · UAV-01' :
                                      'Awaiting backend link';

  const readyTxt =
    telemetry.armingStatus === 1
      ? 'READY (CHECKS PASSED)'
      : telemetry.armingStatus === 0
      ? (telemetry.prearmMsg ? `ARMING BLOCKED: ${telemetry.prearmMsg}` : 'CHECKS FAILED')
      : (mission.state === 'READY' ? 'AWAITING LINK' : statusTag);

  const safeTxt = telemetry.armed ? 'ARMED · MOTORS LIVE' : 'DISARMED · SAFE';

  return (
    <>
      <section className="panel" aria-label="Control">
        <div className="ph">
          <span>Control</span>
          <span className="tg" id="statusTag">{statusTag}</span>
        </div>
        <div className="pb ctl">
          <div className="conn" id="ctlConn">{connText}</div>

          {/* Start button */}
          <button
            className="b act"
            type="button"
            disabled={isActive || !isLive}
            onClick={startMission}
          >
            <span aria-hidden="true">▶</span>
            {isActive ? '● Mission Active' : '▶ Start Mission'}
          </button>

          <div className="btnrow">
            {/* Abort button */}
            <button
              className="b"
              type="button"
              disabled={!isActive}
              onClick={abortMission}
            >
              <span aria-hidden="true" style={{ color: '#ff6b6b' }}>■</span>
              Abort
            </button>
            <button className="b" type="button" onClick={() => setCfgOpen(true)}>
              Config…
            </button>
          </div>

          {/* State indicator */}
          <div className="stline">
            <span className="state-marker" style={{ background: markerColor }} />
            <span id="stateText">{mission.stateTitle}</span>
          </div>
          <div className="state-helper" id="stateHelper">{mission.stateHelper}</div>

          <div className="state-meta">
            <span>Readiness</span>
            <strong id="readyTxt">{readyTxt}</strong>
          </div>
          <div className="state-meta">
            <span>Safety</span>
            <strong id="safeTxt">{safeTxt}</strong>
          </div>
        </div>
      </section>

      <ConfigDialog open={cfgOpen} onClose={() => setCfgOpen(false)} />
    </>
  );
}
