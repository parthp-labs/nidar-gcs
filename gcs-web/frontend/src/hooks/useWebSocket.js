/**
 * useWebSocket — bridges wsClient singleton ↔ Zustand store.
 *
 * Two separate effects:
 *   1. Register message/state callbacks ONCE on mount (always, regardless of mode).
 *      Uses storeRef so the closures always see the latest store actions.
 *   2. Connect/disconnect whenever config.source or config.wsUrl changes.
 */

import React, { useEffect, useRef } from 'react';
import * as wsClient from '../services/wsClient.js';
import useGcsStore from './useGcsStore.js';

export default function useWebSocket() {
  const store = useGcsStore();
  const storeRef = useRef(store);
  storeRef.current = store; // always up-to-date, no stale closure

  // ── Effect 1: Register callbacks ONCE — independent of mode ────────────────
  // These handlers live for the lifetime of the app.
  // Using storeRef means they always call the current store actions
  // even if config changes after mount.
  useEffect(() => {
    wsClient.setOnMessage((msg) => {
      const st = storeRef.current;
      if (!msg || typeof msg !== 'object') return;

      switch (msg.type) {
        case 'telemetry':
          st.applyTelemetry(msg);
          break;
        case 'pose':
          st.applyPose(msg);
          break;
        case 'map':
          st.applyMap(msg);
          break;
        case 'detections':
          st.applyDetections(msg);
          break;
        case 'survivor':
          st.applySurvivor(msg);
          break;
        case 'mission':
          handleMission(msg, st);
          break;
        case 'mission_state':
          handleLiveMissionState(msg, st);
          break;
        case 'alert':
          if (typeof msg.key === 'string') {
            st.setAlert(msg.key, msg.level ?? 'warn', String(msg.text ?? ''));
          }
          break;
        case 'ack':
          handleAck(msg, st);
          break;
        case 'command_response':
          handleCommandResponse(msg, st);
          break;
        case 'system_event':
          handleSystemEvent(msg, st);
          break;
        default:
          st.addLog(`Unknown message type: ${msg.type}`, 'WARN');
      }
    });

    wsClient.setOnState((wsState, targetUrl) => {
      const st = storeRef.current;
      const wsUrl = targetUrl || storeRef.current.config.wsUrl;
      st.setWsState(wsState);

      if (wsState === 'open') {
        st.addLog(`Connected to ${wsUrl}`);
        st.setAlert('comms', 'ok',   'CONNECTED');
        st.setAlert('ready', 'warn', 'LINK OK · AWAITING STATE');
        st.showToast('WebSocket connected');
      } else if (wsState === 'closed') {
        st.addLog(`Link closed (${wsUrl})`, 'WARN');
        st.setAlert('comms', 'warn', 'LINK LOST');
        const { mission } = storeRef.current;
        if (mission.state === 'ACTIVE') {
          st.setMissionState({
            stateTitle:  'Communication link lost.',
            stateHelper: 'Mission state unknown.',
          });
        }
      } else if (wsState === 'error') {
        st.addLog(`WebSocket error connecting to ${wsUrl}`, 'ERROR');
        st.setAlert('comms', 'crit', 'WS ERROR');
      }
    });

    // Cleanup only on unmount (full app teardown)
    return () => {
      wsClient.setOnMessage(null);
      wsClient.setOnState(null);
      wsClient.disconnect();
    };
  }, []); // ← intentionally empty: register once, never re-register

  // ── Effect 2: Connect / disconnect when source or URL changes ──────────────
  // This runs on mount AND whenever the user switches SIM ↔ LIVE or edits the URL.
  useEffect(() => {
    if (store.config.source === 'ws') {
      wsClient.connect(store.config.wsUrl);
    } else {
      wsClient.disconnect();
    }
  }, [store.config.source, store.config.wsUrl]);
}

// ── Mission Stage Constants ───────────────────────────────────────────────────
export const STAGE_NAMES = [
  'INITIALIZATION',
  'SYSTEM_CHECK',
  'READY',
  'ARMING',
  'TAKEOFF',
  'MISSION_ACTIVE',
  'MISSION_TERMINATION',
  'RECOVERY_DECISION',
  'RETURN',
  'ALTERNATE_LANDING',
  'LANDING',
  'COMPLETE',
];

// Normalized phase string to 1-based stage index
const PHASE_TO_STAGE = {
  INITIALIZATION: 1,
  SYSTEM_CHECK: 2,
  SYSTEMCHECK: 2,
  'SYSTEM CHECK': 2,
  READY: 3,
  ARMING: 4,
  TAKEOFF: 5,
  MISSION_ACTIVE: 6,
  MISSIONACTIVE: 6,
  'MISSION ACTIVE': 6,
  MISSION_TERMINATION: 7,
  MISSIONTERMINATION: 7,
  'MISSION TERMINATION': 7,
  RECOVERY_DECISION: 8,
  RECOVERYDECISION: 8,
  'RECOVERY DECISION': 8,
  RETURN: 9,
  ALTERNATE_LANDING: 10,
  ALTERNATELANDING: 10,
  'ALTERNATE LANDING': 10,
  LANDING: 11,
  COMPLETE: 12,
};

// Map phase_code (0-indexed or 1-indexed)
// phase_code: 2 for READY -> 0: INIT, 1: SYS_CHECK, 2: READY, 3: ARMING, 4: TAKEOFF, 5: ACTIVE, etc.
const PHASE_CODE_TO_STAGE = {
  0: 1,  // INITIALIZATION
  1: 2,  // SYSTEM_CHECK
  2: 3,  // READY
  3: 4,  // ARMING
  4: 5,  // TAKEOFF
  5: 6,  // MISSION_ACTIVE
  6: 7,  // MISSION_TERMINATION
  7: 8,  // RECOVERY_DECISION
  8: 9,  // RETURN
  9: 10, // ALTERNATE_LANDING
  10: 11,// LANDING
  11: 12,// COMPLETE
};


// ── Mission state handler ─────────────────────────────────────────────────────
function handleMission(msg, st) {
  const patch = {};

  // Resolve stage index (1-11)
  let stageIdx = msg.stage;
  if (typeof stageIdx !== 'number' && msg.stage_name) {
    const foundIdx = STAGE_NAMES.findIndex(
      (n) => n.toUpperCase() === String(msg.stage_name).toUpperCase()
    );
    if (foundIdx !== -1) stageIdx = foundIdx + 1;
  }
  if (typeof stageIdx === 'number') {
    patch.stage = Math.max(1, Math.min(11, stageIdx));
    patch.stageName = STAGE_NAMES[patch.stage - 1];
  }

  // Stage status (WAITING, ACTIVE, COMPLETED, FAILED)
  if (msg.status) {
    patch.stageStatus = String(msg.status).toUpperCase();
  }

  // Stages status map
  if (msg.stages_status && typeof msg.stages_status === 'object') {
    patch.stagesStatus = { ...msg.stages_status };
  }

  // Overall mission state
  if (msg.state) {
    patch.state = String(msg.state).toUpperCase();
  }

  // Onboard timer fields
  if (msg.elapsed != null && isFinite(+msg.elapsed)) {
    patch.elapsed = +msg.elapsed;
  }
  if (msg.remaining != null && isFinite(+msg.remaining)) {
    patch.remaining = +msg.remaining;
  }

  // Recorded survivors
  if (msg.survivors_count != null && isFinite(+msg.survivors_count)) {
    patch.survivorsCount = +msg.survivors_count;
  }

  // Termination & Recovery & Landing
  if (msg.termination_reason != null) patch.terminationReason = String(msg.termination_reason);
  if (msg.recovery_decision != null)  patch.recoveryDecision = String(msg.recovery_decision);
  if (msg.recovery_status != null)    patch.recoveryStatus = String(msg.recovery_status);
  if (msg.landing_status != null)     patch.landingStatus = String(msg.landing_status);

  // Preflight & configuration
  if (msg.preflight && typeof msg.preflight === 'object') {
    patch.preflight = {
      passed: !!msg.preflight.passed,
      fresh: msg.preflight.fresh !== false,
      checks: msg.preflight.checks || {},
      reasons: Array.isArray(msg.preflight.reasons) ? msg.preflight.reasons : [],
    };
  }
  if (msg.config_valid != null) {
    patch.configValid = !!msg.config_valid;
  }

  if (msg.text) {
    patch.stateTitle = msg.text;
  }

  // Alert updates based on state
  if (patch.state === 'ACTIVE' || patch.stage === 6) {
    st.setAlert('mission', 'ok', 'MISSION ACTIVE');
  } else if (patch.state === 'COMPLETE' || patch.stage === 11) {
    st.setAlert('mission', 'ok', 'COMPLETE');
    st.setAlert('ready', 'ok', 'MISSION COMPLETED');
  } else if (patch.state === 'FAILED' || patch.stageStatus === 'FAILED') {
    st.setAlert('mission', 'crit', 'FAILED');
  } else if (patch.state === 'ABORTED' || patch.terminationReason === 'OPERATOR ABORT') {
    st.setAlert('abort', 'crit', 'ABORTED');
    st.setAlert('mission', 'crit', 'ABORTED');
  }

  st.setMissionState(patch);
  st.touchData(msg.seq ?? null);
}

// ── Ack handler ───────────────────────────────────────────────────────────────
function handleAck(msg, st) {
  const ackState = msg.state
    ? String(msg.state).toUpperCase()
    : msg.ok === true
    ? 'ACCEPTED'
    : msg.ok === false
    ? 'REJECTED'
    : 'RECEIVED';

  const reason = msg.reason || msg.text || '';
  const cmd = msg.cmd || 'UNKNOWN';

  st.setCommandAck({
    cmd,
    state: ackState,
    reason,
  });

  if (ackState === 'REJECTED' || ackState === 'FAILED') {
    const errorMsg = `Command ${cmd} ${ackState.toLowerCase()}${reason ? `: ${reason}` : ''}`;
    st.addLog(errorMsg, 'ERROR');
    st.showToast(errorMsg);
  } else if (ackState === 'ACCEPTED' || ackState === 'EXECUTING') {
    st.addLog(`Command ACK: ${cmd} (${ackState})`, 'INFO');
  } else if (ackState === 'COMPLETED') {
    st.addLog(`Command completed: ${cmd}`, 'INFO');
  } else {
    st.addLog(`Command ACK: ${cmd} [${ackState}]`, 'INFO');
  }
}

// ── Command Response handler (from drone) ──────────────────────────────────
function handleCommandResponse(msg, st) {
  const isAccepted = msg.accepted === true || msg.ok === true;
  const cmd = msg.cmd || 'COMMAND';
  const text = msg.message || (isAccepted ? 'Accepted' : 'Rejected');
  const level = isAccepted ? 'INFO' : 'ERROR';
  const reqTag = msg.request_id ? ` [${msg.request_id}]` : '';

  // Use [MISSION] prefix for set_mission_config and READY stage configs
  const isMissionConfig =
    cmd.toLowerCase() === 'set_mission_config' ||
    cmd.toLowerCase() === 'ready' ||
    (st.mission && (st.mission.stage === 3 || st.mission.stageName === 'READY'));

  const prefix = isMissionConfig ? '[MISSION]' : '[RESP]';

  // Log to Event Log
  st.addLog(`${prefix} ${cmd}${reqTag}: ${text}`, level);

  if (isAccepted) {
    st.showToast(`${cmd}: ${text}`);
  } else {
    st.showToast(`Failed ${cmd}: ${text}`);
  }

  // Clear pending state in store
  st.setCommandAck({
    cmd,
    state: isAccepted ? 'ACCEPTED' : 'REJECTED',
    reason: text,
  });

  st.touchData(msg.seq ?? null);
}

// ── System Event handler ──────────────────────────────────────────────────────
function handleSystemEvent(msg, st) {
  // Determine appropriate log level based on state or severity
  const stateStr = msg.state ? String(msg.state).toUpperCase() : '';
  const level =
    stateStr === 'ERROR' || stateStr === 'FAILED' || stateStr === 'CRITICAL'
      ? 'ERROR'
      : stateStr === 'WARN' || stateStr === 'WARNING'
      ? 'WARN'
      : 'INFO';

  const prefix = msg.subsystem ? `[${msg.subsystem}] ` : '';
  const stateTag = stateStr ? `(${stateStr}) ` : '';
  const content = msg.message || msg.text || msg.description || JSON.stringify(msg);

  st.addLog(`${prefix}${stateTag}${content}`.trim(), level);
  st.touchData(msg.seq ?? null);
}

// ── Live mission_state handler (from Drone Mission Manager) ───────────────────
let lastLoggedMissionMsg = null;

function handleLiveMissionState(msg, st) {

  // Use state_revision to ignore outdated updates
  const currentRev = st.mission.stateRevision;
  if (
    typeof msg.state_revision === 'number' &&
    typeof currentRev === 'number' &&
    msg.state_revision < currentRev
  ) {
    // Ignore outdated packet
    st.touchData(msg.seq ?? null);
    return;
  }

  // 1. Resolve stage index (1 to 12)
  let stageIdx = null;

  // Check phase string first
  if (msg.phase != null) {
    const norm = String(msg.phase).trim().toUpperCase();
    if (PHASE_TO_STAGE[norm] != null) {
      stageIdx = PHASE_TO_STAGE[norm];
    }
  }

  // Fallback to phase_code
  if (stageIdx == null && typeof msg.phase_code === 'number') {
    if (PHASE_CODE_TO_STAGE[msg.phase_code] != null) {
      stageIdx = PHASE_CODE_TO_STAGE[msg.phase_code];
    } else if (msg.phase_code >= 1 && msg.phase_code <= 12) {
      // Direct 1-based index fallback
      stageIdx = msg.phase_code;
    }
  }

  // Default to 1 if unresolvable
  stageIdx = Math.max(1, Math.min(12, stageIdx || st.mission.stage || 1));
  const stageName = STAGE_NAMES[stageIdx - 1];

  const patch = {
    stage: stageIdx,
    stageName: stageName,
    stageStatus: 'ACTIVE',
  };

  if (typeof msg.state_revision === 'number') {
    patch.stateRevision = msg.state_revision;
  }

  // Track recovery path if phase is RETURN or ALTERNATE_LANDING
  if (stageIdx === 9 || String(msg.phase).toUpperCase() === 'RETURN') {
    patch.recoveryPath = 'RETURN';
    patch.recoveryDecision = 'RETURN TO EXIT';
    patch.recoveryStatus = 'RETURNING';
  } else if (stageIdx === 10 || String(msg.phase).toUpperCase().includes('ALTERNATE')) {
    patch.recoveryPath = 'ALTERNATE_LANDING';
    patch.recoveryDecision = 'ALTERNATE LANDING';
    patch.recoveryStatus = 'DIVERTING TO ALTERNATE LANDING';
  }

  // Map high-level overall mission state
  if (msg.mission_active === true || stageIdx === 6) {
    patch.state = 'ACTIVE';
  } else if (stageIdx === 12 || String(msg.phase).toUpperCase() === 'COMPLETE') {
    patch.state = 'COMPLETE';
    patch.stageStatus = 'COMPLETED';
  } else if (stageIdx >= 7 && stageIdx <= 10) {
    patch.state = 'RECOVERY';
  } else if (stageIdx <= 3) {
    patch.state = 'READY';
  }

  if (msg.status_text) {
    patch.stateTitle = msg.status_text;
  }
  if (msg.transition_reason) {
    patch.stateHelper = msg.transition_reason;
    if (stageIdx >= 7 && stageIdx <= 10 && !patch.terminationReason) {
      patch.terminationReason = msg.transition_reason;
    }
  }

  // Update alerts
  if (patch.state === 'ACTIVE' || stageIdx === 6) {
    st.setAlert('mission', 'ok', 'MISSION ACTIVE');
  } else if (patch.state === 'COMPLETE' || stageIdx === 12) {
    st.setAlert('mission', 'ok', 'COMPLETE');
    st.setAlert('ready', 'ok', 'MISSION COMPLETED');
  }

  // Log mission state and message to Event Log whenever the state or message is unique
  const phaseLabel = msg.phase || stageName;
  const desc = msg.status_text || msg.transition_reason || msg.message || '';
  const logKey = `${phaseLabel}::${desc}`;

  if (lastLoggedMissionMsg !== logKey) {
    lastLoggedMissionMsg = logKey;
    const logText = desc
      ? `[MISSION] State: ${phaseLabel} — ${desc}`
      : `[MISSION] State: ${phaseLabel}`;
    st.addLog(logText, 'INFO');
  }

  st.setMissionState(patch);
  st.touchData(msg.seq ?? null);
}





