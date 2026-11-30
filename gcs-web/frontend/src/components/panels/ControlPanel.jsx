import React, { useState } from 'react';
import useGcsStore from '../../hooks/useGcsStore.js';
import ConfigDialog from '../ui/ConfigDialog.jsx';
import BasicFlightControlsDialog from '../ui/BasicFlightControlsDialog.jsx';
import * as wsClient from '../../services/wsClient.js';

const MARKER_COLOR = {
  ACTIVE:   '#48B779',
  COMPLETE: '#48B779',
  PENDING:  '#E6AD43',
  ABORTED:  '#D94A4A',
  ABORTING: '#E6AD43',
  FAILED:   '#D94A4A',
  READY:    '#9AA6B2',
  RECOVERY: '#E6AD43',
};

/**
 * ControlPanel — Redesigned as "MISSION CONTROL".
 *
 * Focuses on autonomous competition mission operations:
 * - START MISSION: Prominent green button, gated by preflight checks.
 * - ABORT MISSION: Red danger button with explicit confirmation.
 * - MISSION CONFIGURATION: Opens modal to configure mission parameters (locked during active mission).
 * - BASIC FLIGHT CONTROLS: Subdued secondary button opening manual / maintenance controls modal.
 * - Read-only operational status: Mission state, readiness, armed status, safety.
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
    setMissionState,
    setCommandPending,
    applyTelemetry,
  } = store;

  const [cfgOpen, setCfgOpen] = useState(false);
  const [basicControlsOpen, setBasicControlsOpen] = useState(false);
  const [abortConfirmOpen, setAbortConfirmOpen] = useState(false);

  const isLive = config.source === 'ws';
  const isConnected = connection.wsState === 'open' && connection.linkState !== 'lost';
  const isDisarmed = telemetry.armed === false;

  const currentStageNum = Math.max(1, Math.min(12, mission.stage || 1));

  // Autonomous mission is active from ARMING (stage 4) through TAKEOFF (5) and MISSION ACTIVE (6)
  const isMissionActive =
    (currentStageNum >= 4 && currentStageNum <= 6) ||
    mission.state === 'ACTIVE';

  // Recovery or termination stages (stages 7, 8, 9, 10, 11)
  const isRecoveryActive =
    (currentStageNum >= 7 && currentStageNum <= 11) ||
    mission.state === 'ABORTED' ||
    mission.state === 'ABORTING' ||
    mission.state === 'RECOVERY';

  const isComplete = currentStageNum === 12 || mission.state === 'COMPLETE';


  // ── Preflight Evaluation for START MISSION ──────────────────────────────
  const preflight = mission.preflight || { passed: false, fresh: false, checks: {}, reasons: [] };
  const blockingReasons = [];

  if (!isConnected) {
    blockingReasons.push('Drone communication link not connected');
  }
  if (!isDisarmed) {
    blockingReasons.push('Drone is not safely disarmed');
  }
  if (!preflight.passed) {
    if (preflight.reasons && preflight.reasons.length > 0) {
      blockingReasons.push(...preflight.reasons);
    } else if (telemetry.armingStatus === 0) {
      blockingReasons.push(telemetry.prearmMsg || 'Pre-arm safety checks failed');
    } else {
      blockingReasons.push('Mandatory preflight checks pending or failed');
    }
  }
  if (preflight.fresh === false) {
    blockingReasons.push('Preflight check status is stale');
  }
  if (mission.configValid === false) {
    blockingReasons.push('Mission configuration is invalid');
  }

  // ── Stage completion checks for READY, ARM, TAKEOFF ────────────────────────
  // SYSTEM_CHECK is stage 2: completed if stage > 2 or (stage === 2 && stageStatus === 'COMPLETED')
  const isSystemCheckCompleted =
    currentStageNum > 2 ||
    (currentStageNum === 2 && (mission.stageStatus === 'COMPLETED' || mission.stagesStatus?.[2] === 'COMPLETED'));

  // READY is stage 3: passed/completed once drone reaches ARMING (4), passes stage 3, or stage 3 completed
  const isReadyPassed =
    currentStageNum >= 4 ||
    currentStageNum > 3 ||
    (currentStageNum === 3 && (mission.stageStatus === 'COMPLETED' || mission.stagesStatus?.[3] === 'COMPLETED'));

  // ARMING is stage 4: completed if stage > 4 or telemetry.armed or (stage === 4 && stageStatus === 'COMPLETED')
  const isArmingCompleted =
    currentStageNum > 4 ||
    telemetry.armed === true ||
    (currentStageNum === 4 && (mission.stageStatus === 'COMPLETED' || mission.stagesStatus?.[4] === 'COMPLETED'));

  const canReady =
    isSystemCheckCompleted &&
    !isReadyPassed &&
    !isRecoveryActive &&
    !mission.pendingCommand;

  const canArm =
    isReadyPassed &&
    !telemetry.armed &&
    !isRecoveryActive &&
    !mission.pendingCommand;

  const canTakeoff =
    isArmingCompleted &&
    !isRecoveryActive &&
    !mission.pendingCommand;

  const canStartMission =
    currentStageNum === 3 && // READY stage
    blockingReasons.length === 0 &&
    !mission.pendingCommand;

  const canAbortMission =
    isMissionActive &&
    !isRecoveryActive &&
    !isComplete &&
    !mission.pendingCommand;

  // ── Command Dispatcher ───────────────────────────────────────────────────
  function sendCommand(cmd, payload = {}) {
    const cmdName = typeof cmd === 'string' ? cmd : (cmd.cmd || cmd.type);
    if (mission.pendingCommand) {
      showToast(`Command ${mission.pendingCommand.cmd || mission.pendingCommand.type} is currently pending`);
      return;
    }

    setCommandPending(cmdName);

    const cmdObj = typeof cmd === 'object'
      ? (cmd.type ? cmd : { type: 'command', ...cmd })
      : { type: 'command', cmd: cmdName, ...payload };

    if (isLive) {
      const sent = wsClient.send(cmdObj);
      if (sent) {
        addLog(`Sent: ${cmdObj.type === 'command' ? cmdName : `${cmdObj.type} (${cmdName})`}`, 'INFO');
      } else {
        addLog(`Failed to send ${cmdName}: WebSocket not open`, 'WARN');
        showToast(`Failed: ${cmdName} (No connection)`);
        setCommandPending(null);
      }
    } else {
      // In SIM mode
      addLog(`[SIM] Sent: ${cmdObj.type === 'command' ? cmdName : `${cmdObj.type} (${cmdName})`}`, 'INFO');
      setTimeout(() => {
        if (cmdName === 'START_MISSION') {
          setMissionState({ state: 'ACTIVE', stage: 4, stageStatus: 'ACTIVE' });
        } else if (cmdName === 'ABORT_MISSION') {
          setMissionState({
            state: 'ABORTED',
            stage: 7,
            stageStatus: 'ACTIVE',
            terminationReason: 'OPERATOR ABORT',
            recoveryDecision: 'RETURN TO EXIT',
            recoveryStatus: 'RETURNING',
          });
        } else if (cmdName === 'ready' || cmdName === 'READY' || cmdObj.type === 'set_mission_config') {
          setMissionState({ stage: 3, stageName: 'READY', stageStatus: 'ACTIVE' });
        } else if (cmdName === 'arm' || cmdName === 'ARM') {
          setMissionState({ stage: 4, stageName: 'ARMING', stageStatus: 'COMPLETED' });
          applyTelemetry({ armed: true });
        } else if (cmdName === 'takeoff' || cmdName === 'TAKEOFF' || cmdName === 'start_takeoff') {
          setMissionState({ stage: 5, stageName: 'TAKEOFF', stageStatus: 'ACTIVE' });
          applyTelemetry({ armed: true, mode: 'GUIDED', altitude: cmdObj.altitude || 1.2 });
        }
        setCommandPending(null);
      }, 500);
    }
  }

  function handleReady() {
    if (!canReady) return;
    const configPayload = {
      type: 'command',
      cmd: 'set_mission_config',
      protocol_version: 1,
      request_id: `config-${Date.now().toString().slice(-4)}`,
      exploration_altitude_m: 3.0,
      mission_duration_sec: config.missionDurationSec || 600,
    };

    if (isLive) {
      const sent = wsClient.send(configPayload);
      if (sent) {
        addLog('Sent: set_mission_config', 'INFO');
      } else {
        addLog('Failed to send set_mission_config: WebSocket not open', 'WARN');
        showToast('Failed: set_mission_config (No connection)');
      }
    } else {
      addLog('[SIM] Sent: set_mission_config', 'INFO');
      setMissionState({ stage: 3, stageName: 'READY', stageStatus: 'ACTIVE' });
    }
  }

  function handleArm() {
    if (!canArm) return;
    if (window.confirm('CONFIRM COMMAND: Arm drone motors? WARNING: Propellers will spin.')) {
      sendCommand('arm');
    }
  }

  function handleTakeoff() {
    if (!canTakeoff) return;
    const alt = config.takeoffAltitudeM ?? 1.2;
    if (window.confirm(`CONFIRM TAKEOFF: Climb to hover altitude (${alt}m)?`)) {
      const takeoffPayload = {
        type: 'command',
        cmd: 'start_takeoff',
        request_id: `takeoff-${Date.now().toString().slice(-4)}`,
      };
      sendCommand(takeoffPayload);
    }
  }

  function handleStartMission() {
    if (!canStartMission) return;
    sendCommand('START_MISSION');
  }

  function handleAbortClick() {
    setAbortConfirmOpen(true);
  }

  function handleConfirmAbort() {
    setAbortConfirmOpen(false);
    sendCommand('ABORT_MISSION');
  }

  function handleCancelAbort() {
    setAbortConfirmOpen(false);
  }

  // ── Derived display ───────────────────────────────────────────────────────
  const statusTag =
    isMissionActive              ? 'AUTONOMOUS' :
    isRecoveryActive             ? 'RECOVERY'   :
    isComplete                   ? 'COMPLETE'   :
    mission.state === 'FAILED'   ? 'FAILED'     :
    mission.state === 'PENDING'  ? 'PENDING'    :
                                   'READY';

  const markerColor = MARKER_COLOR[statusTag] ?? '#9AA6B2';

  const readyTxt =
    !isConnected
      ? '—'
      : blockingReasons.length === 0
      ? 'READY (CHECKS PASSED)'
      : `BLOCKED (${blockingReasons.length} issue${blockingReasons.length > 1 ? 's' : ''})`;

  const safeTxt =
    telemetry.armed == null
      ? '—'
      : telemetry.armed
      ? 'ARMED · MOTORS LIVE'
      : 'DISARMED · SAFE';

  return (
    <>
      <section className="panel" aria-label="Mission Control" id="missionControlPanel">
        <div className="ph">
          <span>Mission Control</span>
          <span className="tg" id="statusTag">{statusTag}</span>
        </div>
        <div className="pb ctl">
          {/* Primary Action 1: START MISSION */}
          <button
            className="b b-start-mission"
            type="button"
            disabled={!canStartMission}
            onClick={handleStartMission}
            title={canStartMission ? 'Initiate autonomous mission sequence' : blockingReasons.join('; ')}
          >
            <span aria-hidden="true">▶</span>
            {mission.pendingCommand?.cmd === 'START_MISSION' ? 'Starting Mission…' : 'START MISSION'}
          </button>

          {/* Primary Action 2: ABORT MISSION (with inline confirmation) */}
          {abortConfirmOpen ? (
            <div style={{ display: 'flex', gap: 4, flexDirection: 'column', background: '#250f0f', border: '1px solid #c0392b', borderRadius: 3, padding: 5 }}>
              <div style={{ font: '9px var(--mono)', color: '#fca5a5', textAlign: 'center', lineHeight: 1.25 }}>
                CONFIRM ABORT: Terminate autonomous exploration &amp; initiate automated recovery?
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                <button
                  type="button"
                  className="b b-abort-mission"
                  style={{ flex: 1 }}
                  onClick={handleConfirmAbort}
                >
                  Confirm Abort
                </button>
                <button
                  type="button"
                  className="b"
                  style={{ flex: 1 }}
                  onClick={handleCancelAbort}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              className="b b-abort-mission"
              type="button"
              disabled={!canAbortMission}
              onClick={handleAbortClick}
              title={
                isRecoveryActive
                  ? 'Recovery already in progress'
                  : canAbortMission
                  ? 'Command onboard abort and automated recovery'
                  : 'Abort unavailable: Mission not actively in flight'
              }
            >
              <span aria-hidden="true">⛔</span>
              {isRecoveryActive
                ? 'RECOVERY IN PROGRESS'
                : mission.pendingCommand?.cmd === 'ABORT_MISSION'
                ? 'Aborting Mission…'
                : 'ABORT MISSION'}
            </button>
          )}

          {/* Secondary Actions: Mission Configuration & Basic Flight Controls */}
          <div className="btnrow" style={{ marginTop: 2 }}>
            <button
              className="b"
              type="button"
              onClick={() => setCfgOpen(true)}
              title="Open mission & system configuration"
            >
              ⚙ Mission Config…
            </button>
            <button
              className="b"
              type="button"
              onClick={() => setBasicControlsOpen(true)}
              style={{ color: '#b0c4de' }}
              title="Open low-level manual / maintenance controls"
            >
              🔧 Flight Controls…
            </button>
          </div>

          {/* Preflight action controls: READY, ARM, TAKEOFF */}
          <div className="ctl-btn-row" style={{ marginTop: 4, marginBottom: 2 }}>
            <button
              className="b b-ready"
              type="button"
              onClick={handleReady}
              disabled={!canReady}
              title={
                !isSystemCheckCompleted
                  ? 'Locked: System check must be completed first'
                  : isReadyPassed
                  ? 'READY stage completed'
                  : 'Signal READY state to flight computer'
              }
              style={{ fontWeight: 600, letterSpacing: '0.5px' }}
            >
              READY
            </button>
            <button
              className={`b b-arm${telemetry.armed ? ' active' : ''}`}
              type="button"
              onClick={handleArm}
              disabled={!canArm}
              title={
                !isReadyPassed
                  ? 'Locked: READY stage must be completed first'
                  : telemetry.armed
                  ? 'Drone motors already armed'
                  : 'Arm drone motors'
              }
              style={{ fontWeight: 600, letterSpacing: '0.5px' }}
            >
              ARM
            </button>
            <button
              className="b b-flight-action"
              type="button"
              onClick={handleTakeoff}
              disabled={!canTakeoff}
              title={
                !isArmingCompleted
                  ? 'Locked: ARMING must be completed first'
                  : 'Command Takeoff to hover altitude'
              }
              style={{ fontWeight: 600, letterSpacing: '0.5px' }}
            >
              TAKEOFF
            </button>
          </div>

          {/* Read-only System Status Information */}
          <div className="stline" style={{ marginTop: 4 }}>
            <span className="state-marker" style={{ background: markerColor }} />
            <span id="stateText" style={{ fontWeight: 600 }}>
              {isMissionActive
                ? `AUTONOMOUS · STAGE ${currentStageNum}: ${mission.stageName || 'MISSION ACTIVE'}`
                : isRecoveryActive
                ? `RECOVERY · ${mission.recoveryStatus || 'IN PROGRESS'}`
                : mission.stateTitle || 'Ready for mission.'}
            </span>
          </div>
          <div className="state-helper" id="stateHelper">
            {isMissionActive
              ? 'Autonomous navigation active · Manual controls locked'
              : isRecoveryActive
              ? 'Onboard mission manager executing recovery procedure'
              : mission.stateHelper || 'Waiting for operator start.'}
          </div>

          <div className="state-meta" style={{ marginTop: 4 }}>
            <span>Readiness</span>
            <strong
              id="readyTxt"
              className={readyTxt === '—' ? '' : blockingReasons.length === 0 ? 'highlight-green' : 'highlight-amber'}
              style={readyTxt === '—' ? { color: '#888' } : undefined}
            >
              {readyTxt}
            </strong>
          </div>
          <div className="state-meta">
            <span>Armed Status</span>
            <strong
              id="safeTxt"
              className={telemetry.armed == null ? '' : telemetry.armed ? 'highlight-green' : 'highlight-amber'}
              style={telemetry.armed == null ? { color: '#888' } : undefined}
            >
              {safeTxt}
            </strong>
          </div>
          <div className="state-meta">
            <span>Flight Mode</span>
            <strong id="modeTxt" style={{ color: telemetry.mode ? '#5dade2' : '#888' }}>
              {telemetry.mode ? String(telemetry.mode).toUpperCase() : '—'}
            </strong>
          </div>
        </div>
      </section>

      {/* Mission Configuration Dialog */}
      <ConfigDialog open={cfgOpen} onClose={() => setCfgOpen(false)} />

      {/* Low-Level Flight Controls Modal for Maintenance & Testing */}
      <BasicFlightControlsDialog
        open={basicControlsOpen}
        onClose={() => setBasicControlsOpen(false)}
      />
    </>
  );
}
