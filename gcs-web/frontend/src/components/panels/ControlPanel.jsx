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

  // ── Source quick-switch ───────────────────────────────────────────────────
  // Note: wsClient connect/disconnect is owned by useWebSocket (Effect 2).
  // We only update the store config here; the hook reacts automatically.
  function handleSetSource(e) {
    const src = e.target.value;
    if (src === config.source) return;
    if (isActive) {
      showToast('Stop the mission before changing data source');
      return;
    }
    setConfig({ source: src });
    resetTelemetry();
    store.clearDetections();
    if (src === 'ws') {
      addLog('Switched to LIVE mode');
      showToast('LIVE mode — awaiting backend connection');
    } else {
      addLog('Switched to SIM mode');
      showToast('SIM mode — demo data only');
    }
  }

  // ── Start mission ─────────────────────────────────────────────────────────
  function startMission() {
    if (isActive) return;

    if (isLive) {
      // Commands not yet implemented
      showToast('Start Mission: NOT IMPLEMENTED in LIVE mode');
      addLog('Start Mission not sent: command interface not yet implemented', 'WARN');
      return;
    }

    // SIM mode
    setMissionState({
      state: 'ACTIVE',
      stage: 2,
      elapsed: 0,
      stateTitle: 'Mission running (simulation).',
      stateHelper: 'Illustrative data · no aircraft connected.',
    });
    setAlert('ready',   'idle', 'IN PROGRESS');
    setAlert('mission', 'ok',   'ACTIVE');
    store.applyTelemetry({ mode: 'AUTO SEARCH', armed: true, heading: 0, pitch: 0, roll: 0, battPct: 84 });
    addLog('Simulation mission started');
    showToast('Simulation started — no aircraft connected');
  }

  // ── Abort mission ─────────────────────────────────────────────────────────
  function abortMission() {
    if (isLive) {
      showToast('Abort: NOT IMPLEMENTED in LIVE mode');
      addLog('Abort not sent: command interface not yet implemented', 'WARN');
      return;
    }

    // SIM abort
    setMissionState({
      state: 'ABORTED',
      stateTitle: 'Abort confirmed.',
      stateHelper: 'Simulated stop · no aircraft involved.',
    });
    setAlert('abort',   'crit', 'CONFIRMED');
    setAlert('mission', 'crit', 'ABORTED');
    store.applyTelemetry({ armed: false, mode: 'SAFE STOP' });
    addLog('Abort confirmed (simulation)', 'WARN');
    showToast('Simulation stopped — abort selected');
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

  const connText = !isLive
    ? 'Simulation · UAV-01 (no aircraft)'
    : connection.linkState === 'ok'   ? 'Connected to backend · UAV-01'
    : connection.linkState === 'lost' ? 'Link lost · UAV-01'
    :                                   'Awaiting backend link';

  const readyTxt =
    isLive ? (
      telemetry.armingStatus === 1
        ? 'READY (CHECKS PASSED)'
        : telemetry.armingStatus === 0
        ? (telemetry.prearmMsg ? `ARMING BLOCKED: ${telemetry.prearmMsg}` : 'CHECKS FAILED')
        : (mission.state === 'READY' ? 'AWAITING LINK' : statusTag)
    ) : (
      mission.state === 'ACTIVE'   ? 'MISSION ACTIVE' :
      mission.state === 'COMPLETE' ? 'COMPLETE' :
      mission.state === 'ABORTED'  ? 'ABORTED'  :
      mission.state === 'FAILED'   ? 'FAILED'   :
                                     'SIM READY'
    );

  const safeTxt = isLive
    ? (telemetry.armed ? 'ARMED · MOTORS LIVE' : 'DISARMED · SAFE')
    : 'ABORT AVAILABLE (SIM)';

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
            disabled={isActive || isLive}
            onClick={startMission}
            title={isLive ? 'NOT IMPLEMENTED in LIVE mode' : undefined}
          >
            <span aria-hidden="true">▶</span>
            {isLive ? 'Start Mission (NOT IMPL.)' : isActive ? '● Mission Active' : '▶ Start Mission'}
          </button>

          <div className="btnrow">
            {/* Abort button */}
            <button
              className="b"
              type="button"
              disabled={isLive}
              onClick={abortMission}
              title={isLive ? 'NOT IMPLEMENTED in LIVE mode' : undefined}
            >
              <span aria-hidden="true" style={{ color: '#ff6b6b' }}>■</span>
              {isLive ? 'Abort (NOT IMPL.)' : 'Abort'}
            </button>
            <button className="b" type="button" onClick={() => setCfgOpen(true)}>
              Config…
            </button>
          </div>

          {/* Quick source selector */}
          <div className="btnrow">
            <select
              id="quickSrc"
              aria-label="Data source"
              value={config.source}
              onChange={handleSetSource}
            >
              <option value="sim">SIM (demo)</option>
              <option value="ws">LIVE (backend)</option>
            </select>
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
