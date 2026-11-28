import React, { useEffect } from 'react';
import useGcsStore from '../../hooks/useGcsStore.js';
import * as wsClient from '../../services/wsClient.js';

const FLIGHT_MODES = [
  'BRAKE', 'GUIDED', 'AUTO', 'LOITER',
  'ALT_HOLD', 'STAB', 'LAND', 'RTL',
];

/**
 * BasicFlightControlsDialog — Modal dialog for authorized manual / maintenance flight controls.
 * Low-level controls are moved here to keep the primary dashboard focused on autonomous mission control.
 *
 * @param {{ open: boolean, onClose: () => void }} props
 */
export default function BasicFlightControlsDialog({ open, onClose }) {
  const store = useGcsStore();
  const {
    config,
    mission,
    telemetry,
    addLog,
    showToast,
    applyTelemetry,
  } = store;

  // Handle ESC key to close
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isLive = config.source === 'ws';

  // An autonomous mission owns flight control from ARMING (4) through LANDING (11)
  const isAutonomousActive =
    (mission.stage >= 4 && mission.stage <= 11) ||
    mission.state === 'ACTIVE' ||
    mission.state === 'ABORTING' ||
    mission.state === 'RECOVERY';


  // ── Command Dispatcher ───────────────────────────────────────────────────
  function sendCommand(cmdObj) {
    if (isLive) {
      const sent = wsClient.send(cmdObj);
      if (sent) {
        addLog(`Sent manual control: ${cmdObj.cmd}${cmdObj.mode ? ` (${cmdObj.mode})` : ''}`, 'INFO');
      } else {
        addLog(`Failed to send ${cmdObj.cmd}: WebSocket not open`, 'WARN');
        showToast(`Failed: ${cmdObj.cmd} (No connection)`);
      }
    } else {
      // In SIM mode
      if (cmdObj.cmd === 'arm') applyTelemetry({ armed: true });
      else if (cmdObj.cmd === 'disarm' || cmdObj.cmd === 'kill') applyTelemetry({ armed: false });
      else if (cmdObj.cmd === 'takeoff') applyTelemetry({ armed: true, mode: 'GUIDED', altitude: cmdObj.altitude || 1.2 });
      else if (cmdObj.cmd === 'land') applyTelemetry({ mode: 'LAND' });
      else if (cmdObj.cmd === 'hold') applyTelemetry({ mode: 'BRAKE' });
      else if (cmdObj.cmd === 'mode') applyTelemetry({ mode: cmdObj.mode });
      addLog(`[SIM] Manual command executed: ${cmdObj.cmd}`, 'INFO');
    }
  }

  // ── Motors & Safety Actions ───────────────────────────────────────────────
  function handleArm() {
    if (isAutonomousActive) {
      showToast('Arming locked: Autonomous mission owns flight control');
      return;
    }
    if (window.confirm('CONFIRM MANUAL OPERATION: Arm drone motors for maintenance? WARNING: Propellers will spin.')) {
      sendCommand({ type: 'command', cmd: 'arm' });
    }
  }

  function handleDisarm() {
    // Restrict DISARM to safe conditions: only permitted if drone altitude is near ground or vehicle is safe
    const isAirborne = (telemetry.altitude != null && telemetry.altitude > 0.3) || isAutonomousActive;
    if (isAirborne) {
      if (!window.confirm('HIGH RISK: Aircraft altitude > 0.3m or autonomous mission running! Emergency forced disarm?')) {
        return;
      }
    } else {
      if (!window.confirm('CONFIRM COMMAND: Disarm drone motors?')) {
        return;
      }
    }
    sendCommand({ type: 'command', cmd: 'disarm' });
  }

  function handleKill() {
    // Explicit confirmation for emergency kill
    if (window.confirm('EMERGENCY MOTOR KILL: Immediately cut all motor power? WARNING: Aircraft will lose all lift and drop instantly.')) {
      sendCommand({ type: 'command', cmd: 'kill' });
    }
  }

  // ── Flight Actions ────────────────────────────────────────────────────────
  function handleTakeoff() {
    if (isAutonomousActive) {
      showToast('Takeoff locked: Autonomous mission owns flight control');
      return;
    }
    const alt = config.takeoffAltitudeM ?? 1.2;
    if (window.confirm(`CONFIRM MANUAL TAKEOFF: Takeoff to ${alt}m hover altitude?`)) {
      sendCommand({ type: 'command', cmd: 'takeoff', altitude: alt });
    }
  }

  function handleLand() {
    if (isAutonomousActive) {
      showToast('Manual landing locked: Autonomous mission owns flight control');
      return;
    }
    if (window.confirm('CONFIRM MANUAL COMMAND: Command vertical landing?')) {
      sendCommand({ type: 'command', cmd: 'land' });
    }
  }

  function handleHold() {
    if (isAutonomousActive) {
      showToast('Hold locked: Autonomous mission owns flight control');
      return;
    }
    sendCommand({ type: 'command', cmd: 'hold' });
  }

  // ── Flight Mode ───────────────────────────────────────────────────────────
  function handleSetMode(mode) {
    if (isAutonomousActive) {
      showToast('Flight mode locked: Autonomous mission owns flight control');
      return;
    }
    sendCommand({ type: 'command', cmd: 'mode', mode });
  }

  const currentMode = (telemetry.mode || '').toUpperCase();

  return (
    <dialog open aria-label="Basic Flight Controls" style={{ maxWidth: 440, width: '92vw' }}>
      <div className="ph">
        <span>BASIC FLIGHT CONTROLS (MANUAL / MAINTENANCE)</span>
        <button className="x" onClick={onClose} type="button" aria-label="Close">✕</button>
      </div>

      <div className="pb" style={{ padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {/* Safety Lockout Notice */}
        {isAutonomousActive && (
          <div style={{
            background: 'linear-gradient(#3a1d1d, #200d0d)',
            border: '1px solid #d94a4a',
            borderRadius: 3,
            padding: '5px 8px',
            fontSize: '9.5px',
            fontFamily: 'var(--mono)',
            color: '#fca5a5',
            lineHeight: 1.35,
          }}>
            ⛔ <strong>MANUAL CONTROLS LOCKED:</strong> An autonomous competition mission is actively executing. Low-level flight controls are disabled to protect autonomous navigation. Use <strong>Abort Mission</strong> in Mission Control if emergency recovery is required.
          </div>
        )}

        {!isAutonomousActive && (
          <div style={{
            background: '#161616',
            border: '1px solid #444',
            borderRadius: 3,
            padding: '4px 8px',
            fontSize: '9px',
            color: 'var(--dim)',
            lineHeight: 1.3,
          }}>
            ℹ Use low-level controls for preflight bench verification, manual motor testing, or post-mission maintenance only.
          </div>
        )}

        {/* 1. MOTORS & SAFETY */}
        <div className="ctl-section-header">
          <span>MOTORS &amp; SAFETY</span>
          <strong className={`ctl-status-val ${telemetry.armed ? 'armed' : 'disarmed'}`}>
            {telemetry.armed ? 'ARMED · PROPELLERS LIVE' : 'DISARMED · SAFE'}
          </strong>
        </div>
        <div className="ctl-btn-row">
          <button
            className="b b-arm"
            type="button"
            disabled={isAutonomousActive}
            onClick={handleArm}
            title={isAutonomousActive ? 'Disabled during active autonomous mission' : 'Arm motors (manual confirmation)'}
          >
            ⚡ Arm
          </button>
          <button
            className="b b-disarm"
            type="button"
            onClick={handleDisarm}
            title="Disarm motors (guarded)"
          >
            ❚❚ Disarm
          </button>
          <button
            className="b b-kill"
            type="button"
            onClick={handleKill}
            title="EMERGENCY ONLY: Immediate motor kill with explicit confirmation"
          >
            ⬡ KILL
          </button>
        </div>

        {/* 2. FLIGHT ACTIONS */}
        <div className="ctl-section-header">
          <span>FLIGHT ACTIONS</span>
          <strong className="ctl-status-val info">
            {isAutonomousActive ? 'LOCKED · AUTO MISSION' : `${config.takeoffAltitudeM ?? 1.2}M HOVER`}
          </strong>
        </div>
        <div className="ctl-btn-row">
          <button
            className="b b-flight-action"
            type="button"
            disabled={isAutonomousActive}
            onClick={handleTakeoff}
            title={isAutonomousActive ? 'Disabled during active autonomous mission' : 'Takeoff to configured hover altitude'}
          >
            ▲ Takeoff
          </button>
          <button
            className="b b-flight-action"
            type="button"
            disabled={isAutonomousActive}
            onClick={handleLand}
            title={isAutonomousActive ? 'Disabled during active autonomous mission' : 'Command autonomous vertical landing'}
          >
            ▼ Land
          </button>
          <button
            className="b b-hold"
            type="button"
            disabled={isAutonomousActive}
            onClick={handleHold}
            title={isAutonomousActive ? 'Disabled during active autonomous mission' : 'Command immediate position hold (BRAKE)'}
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
                disabled={isAutonomousActive}
                className={`mode-btn${isModeActive ? ' active' : ''}`}
                onClick={() => handleSetMode(mode)}
                title={isAutonomousActive ? 'Mode locked during autonomous mission' : `Switch to ${mode}`}
              >
                {mode}
              </button>
            );
          })}
        </div>

        {/* Dialog Footer */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4, paddingTop: 4, borderTop: '1px solid #222' }}>
          <button className="b" type="button" onClick={onClose} style={{ minWidth: 70 }}>
            Close
          </button>
        </div>
      </div>
    </dialog>
  );
}
