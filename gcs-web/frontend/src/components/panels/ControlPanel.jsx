import React, { useState } from 'react';
import useGcsStore from '../../hooks/useGcsStore.js';
import ConfigDialog from '../ui/ConfigDialog.jsx';
import * as wsClient from '../../services/wsClient.js';

const MARKER_COLOR = {
  ACTIVE:   '#48B779',
  COMPLETE: '#48B779',
  PENDING:  '#E6AD43',
  ABORTED:  '#D94A4A',
  ABORTING: '#E6AD43',
  FAILED:   '#D94A4A',
  READY:    '#9AA6B2',
};

const FLIGHT_MODES = [
  'BRAKE', 'GUIDED', 'AUTO', 'LOITER',
  'ALT_HOLD', 'STAB', 'LAND', 'RTL',
];

/**
 * ControlPanel — direct drone command controls & mission management.
 */
export default function ControlPanel() {
  const store = useGcsStore();
  const {
    config,
    connection,
    mission,
    telemetry,
    addLog,
    showToast,
    applyTelemetry,
    setMissionState,
  } = store;

  const [cfgOpen, setCfgOpen] = useState(false);

  const isLive = config.source === 'ws';
  const isActive = mission.state === 'ACTIVE';

  // ── Command Dispatcher ───────────────────────────────────────────────────
  function sendCommand(cmdObj) {
    if (isLive) {
      const sent = wsClient.send(cmdObj);
      if (sent) {
        addLog(`Sent command: ${cmdObj.cmd}${cmdObj.mode ? ` (${cmdObj.mode})` : ''}`, 'INFO');
      } else {
        addLog(`Failed to send command ${cmdObj.cmd}: WebSocket not open`, 'WARN');
        showToast(`Failed: ${cmdObj.cmd} (No connection)`);
      }
    } else {
      // In SIM mode, locally update state for interactive testing
      if (cmdObj.cmd === 'arm') applyTelemetry({ armed: true });
      else if (cmdObj.cmd === 'disarm' || cmdObj.cmd === 'kill') applyTelemetry({ armed: false });
      else if (cmdObj.cmd === 'takeoff') applyTelemetry({ armed: true, mode: 'GUIDED', altitude: cmdObj.altitude || 1.2 });
      else if (cmdObj.cmd === 'land') applyTelemetry({ mode: 'LAND' });
      else if (cmdObj.cmd === 'hold') applyTelemetry({ mode: 'BRAKE' });
      else if (cmdObj.cmd === 'mode') applyTelemetry({ mode: cmdObj.mode });
      else if (cmdObj.cmd === 'start_mission') setMissionState({ state: 'ACTIVE', stage: 1 });
      else if (cmdObj.cmd === 'abort') setMissionState({ state: 'ABORTED' });
      addLog(`[SIM] Command executed: ${cmdObj.cmd}`, 'INFO');
    }
  }

  // ── Mission Actions ───────────────────────────────────────────────────────
  function startMission() {
    if (isActive) return;
    sendCommand({ type: 'command', cmd: 'start_mission' });
  }

  function abortMission() {
    sendCommand({ type: 'command', cmd: 'abort' });
  }

  // ── Motors & Safety Actions ───────────────────────────────────────────────
  function handleArm() {
    if (window.confirm('CONFIRM COMMAND: Arm drone motors?')) {
      sendCommand({ type: 'command', cmd: 'arm' });
    }
  }

  function handleDisarm() {
    if (window.confirm('CONFIRM COMMAND: Disarm drone motors?')) {
      sendCommand({ type: 'command', cmd: 'disarm' });
    }
  }

  function handleKill() {
    // Immediate emergency kill without blocking prompt
    sendCommand({ type: 'command', cmd: 'kill' });
  }

  // ── Flight Actions ────────────────────────────────────────────────────────
  function handleTakeoff() {
    sendCommand({ type: 'command', cmd: 'takeoff', altitude: 1.2 });
  }

  function handleLand() {
    sendCommand({ type: 'command', cmd: 'land' });
  }

  function handleHold() {
    sendCommand({ type: 'command', cmd: 'hold' });
  }

  // ── Flight Mode ───────────────────────────────────────────────────────────
  function handleSetMode(mode) {
    sendCommand({ type: 'command', cmd: 'mode', mode });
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

  const readyTxt =
    telemetry.armingStatus === 1
      ? 'READY (CHECKS PASSED)'
      : telemetry.armingStatus === 0
      ? (telemetry.prearmMsg ? `ARMING BLOCKED: ${telemetry.prearmMsg}` : 'CHECKS FAILED')
      : (mission.state === 'READY' ? 'READY TO COMMAND' : statusTag);

  const safeTxt = telemetry.armed ? 'ARMED · MOTORS LIVE' : 'DISARMED · SAFE';

  const currentMode = (telemetry.mode || '').toUpperCase();

  return (
    <>
      <section className="panel" aria-label="Control">
        <div className="ph">
          <span>Control</span>
          <span className="tg" id="statusTag">{statusTag}</span>
        </div>
        <div className="pb ctl">
          {/* Start Mission button */}
          <button
            className="b act"
            type="button"
            disabled={isActive}
            onClick={startMission}
          >
            <span aria-hidden="true">▶</span>
            {isActive ? '● Mission Active' : 'Start Mission'}
          </button>

          {/* Abort & Config buttons */}
          <div className="btnrow">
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

          {/* 1. MOTORS & SAFETY */}
          <div className="ctl-section-header">
            <span>MOTORS &amp; SAFETY</span>
            <strong className={`ctl-status-val ${telemetry.armed ? 'armed' : 'disarmed'}`}>
              {telemetry.armed ? 'ARMED' : 'DISARMED'}
            </strong>
          </div>
          <div className="ctl-btn-row">
            <button
              className="b b-arm"
              type="button"
              onClick={handleArm}
              title="Arm motors (with confirmation)"
            >
              ⚡ Arm
            </button>
            <button
              className="b b-disarm"
              type="button"
              onClick={handleDisarm}
              title="Disarm motors (with confirmation)"
            >
              ❚❚ Disarm
            </button>
            <button
              className="b b-kill"
              type="button"
              onClick={handleKill}
              title="Immediate emergency motor kill"
            >
              ⬡ Kill
            </button>
          </div>

          {/* 2. FLIGHT ACTIONS */}
          <div className="ctl-section-header">
            <span>FLIGHT ACTIONS</span>
            <strong className="ctl-status-val info">1.2M HOVER</strong>
          </div>
          <div className="ctl-btn-row">
            <button
              className="b b-flight-action"
              type="button"
              onClick={handleTakeoff}
              title="Takeoff to 1.2m default hover altitude"
            >
              ▲ Takeoff
            </button>
            <button
              className="b b-flight-action"
              type="button"
              onClick={handleLand}
              title="Command autonomous vertical landing"
            >
              ▼ Land
            </button>
            <button
              className="b b-hold"
              type="button"
              onClick={handleHold}
              title="Command immediate position hold (BRAKE)"
            >
              ✋ Hold
            </button>
          </div>

          {/* 3. FLIGHT MODE (Direct 4x2 Button Grid) */}
          <div className="ctl-section-header">
            <span>FLIGHT MODE</span>
            <strong className="ctl-status-val info">{telemetry.mode || 'BRAKE'}</strong>
          </div>
          <div className="mode-grid">
            {FLIGHT_MODES.map((mode) => {
              const isModeActive =
                currentMode === mode ||
                (mode === 'STAB' && currentMode === 'STABILIZE');
              return (
                <button
                  key={mode}
                  type="button"
                  className={`mode-btn${isModeActive ? ' active' : ''}`}
                  onClick={() => handleSetMode(mode)}
                >
                  {mode}
                </button>
              );
            })}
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
