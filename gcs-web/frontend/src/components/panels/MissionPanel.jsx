import React from 'react';
import useGcsStore from '../../hooks/useGcsStore.js';
import { formatElapsed } from '../../utils/format.js';

export const MISSION_STAGES = [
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

/**
 * Determine display status for each of the checklist stages.
 * Status values: 'WAITING' | 'ACTIVE' | 'COMPLETED' | 'FAILED'
 *
 * Requirements:
 * - Previous stages: mark as completed.
 * - Current stage: highlight as active/in progress.
 * - Handle both RETURN (stage 9) and ALTERNATE_LANDING (stage 10) as recovery paths.
 */
function getStageStatus(index, currentStage, stageStatus, overallState, stagesStatus = {}, recoveryPath = null) {
  const stageNum = index + 1; // 1 to 12

  // Specific backend override per stage if available
  if (stagesStatus[stageNum]) {
    return stagesStatus[stageNum];
  }

  // Handle recovery paths:
  // If the drone is taking RETURN (stage 9), ALTERNATE_LANDING (stage 10) is not executed.
  // If the drone is taking ALTERNATE_LANDING (stage 10), RETURN (stage 9) was bypassed.
  if (recoveryPath === 'RETURN' && stageNum === 10) {
    return 'WAITING';
  }
  if (recoveryPath === 'ALTERNATE_LANDING' && stageNum === 9) {
    return 'WAITING';
  }

  // If drone progressed beyond recovery (stage >= 11):
  if (currentStageNumExceeded(currentStage, stageNum, recoveryPath)) {
    return 'COMPLETED';
  }

  if (stageNum === currentStage) {
    if (stageStatus) return stageStatus;
    if (overallState === 'FAILED' || overallState === 'ABORTED') return 'FAILED';
    if (overallState === 'COMPLETE') return 'COMPLETED';
    return 'ACTIVE';
  }

  if (stageNum < currentStage) {
    return 'COMPLETED';
  }

  return 'WAITING';
}

function currentStageNumExceeded(currentStage, stageNum, recoveryPath) {
  if (currentStage > stageNum) {
    // If we're at or past LANDING (11) or COMPLETE (12)
    if (currentStage >= 11) {
      if (recoveryPath === 'RETURN' && stageNum === 10) return false;
      if (recoveryPath === 'ALTERNATE_LANDING' && stageNum === 9) return false;
      return true;
    }
    return true;
  }
  return false;
}

/**
 * MissionPanel — read-only state-driven autonomous drone mission tracker.
 * Updates immediately whenever a new mission_state packet arrives over WebSocket.
 */
export default function MissionPanel() {
  const store = useGcsStore();
  const { mission, survivors } = store;

  const {
    stage = 1,
    state: overallState = 'READY',
    stageStatus,
    stagesStatus = {},
    recoveryPath = null,
    elapsed,
    remaining,
    survivorsCount,
    terminationReason,
    recoveryDecision,
    recoveryStatus,
    landingStatus,
    preflight = { passed: false, fresh: false, checks: {}, reasons: [] },
    configValid = true,
  } = mission;

  // Active stage details
  const currentStageNum = Math.max(1, Math.min(MISSION_STAGES.length, stage || 1));
  const activeStageName = MISSION_STAGES[currentStageNum - 1];

  // Progress count: completed stages count
  const completedCount = MISSION_STAGES.filter((_, idx) => {
    const st = getStageStatus(idx, currentStageNum, stageStatus, overallState, stagesStatus, recoveryPath);
    return st === 'COMPLETED';
  }).length;

  // If a recovery path was selected, total stages in execution path is 11 rather than 12
  const totalRelevantStages = recoveryPath ? 11 : 12;
  const progressPercent = Math.min(100, Math.round((completedCount / totalRelevantStages) * 100));

  // Survivors count: use onboard count if reported, else fallback to localised survivors count
  const recordedSurvivorsCount =
    survivorsCount != null
      ? survivorsCount
      : survivors.filter((s) => s.loc).length;

  // ── Render Header Info Banner (Stage Adaptive) ───────────────────────────
  function renderInfoBanner() {
    // 1. Before autonomous exploration (Stages 1 - 3: INITIALIZATION, SYSTEM_CHECK, READY)
    if (currentStageNum <= 3) {
      return (
        <div className="mission-info-banner">
          <div className="mission-info-row">
            <span>Stage:</span>
            <strong className="highlight-cyan">{activeStageName}</strong>
          </div>
          <div className="mission-info-row">
            <span>Preflight Readiness:</span>
            <strong className={preflight.passed ? 'highlight-green' : 'highlight-amber'}>
              {preflight.passed ? 'PASSED (FRESH)' : 'PENDING / FAILED'}
            </strong>
          </div>
          <div className="mission-info-row">
            <span>Mission Config:</span>
            <strong className={configValid ? 'highlight-green' : 'highlight-amber'}>
              {configValid ? 'VALID' : 'INVALID'}
            </strong>
          </div>
        </div>
      );
    }

    // 2. During Autonomous Exploration / Mission Active (Stage 6: MISSION_ACTIVE)
    if (currentStageNum === 6) {
      return (
        <div className="mission-info-banner">
          <div className="mission-info-row">
            <span>Current Stage:</span>
            <strong className="highlight-cyan">AUTONOMOUS EXPLORATION</strong>
          </div>
          <div className="mission-info-row">
            <span>Elapsed:</span>
            <strong className="highlight-green">{formatElapsed(elapsed)}</strong>
            <span>Remaining:</span>
            <strong className="highlight-amber">{formatElapsed(remaining)}</strong>
          </div>
          <div className="mission-info-row">
            <span>Survivors Recorded:</span>
            <strong className="highlight-green">{recordedSurvivorsCount}</strong>
          </div>
        </div>
      );
    }

    // 3. During Termination & Recovery (Stages 7, 8, 9, 10: MISSION_TERMINATION, RECOVERY_DECISION, RETURN, ALTERNATE_LANDING)
    if (currentStageNum >= 7 && currentStageNum <= 10) {
      return (
        <div className="mission-info-banner">
          <div className="mission-info-row">
            <span>Termination Reason:</span>
            <strong className="highlight-red">{terminationReason || 'TIMEOUT / OPERATOR ABORT'}</strong>
          </div>
          <div className="mission-info-row">
            <span>Recovery Path:</span>
            <strong className="highlight-amber">
              {recoveryPath || (currentStageNum === 9 ? 'RETURN' : currentStageNum === 10 ? 'ALTERNATE LANDING' : recoveryDecision || 'EVALUATING')}
            </strong>
          </div>
          <div className="mission-info-row">
            <span>Recovery Status:</span>
            <strong className="highlight-cyan">{recoveryStatus || 'IN PROGRESS'}</strong>
          </div>
        </div>
      );
    }

    // 4. During Landing (Stage 11: LANDING)
    if (currentStageNum === 11) {
      return (
        <div className="mission-info-banner">
          <div className="mission-info-row">
            <span>Current Stage:</span>
            <strong className="highlight-cyan">LANDING</strong>
          </div>
          <div className="mission-info-row">
            <span>Landing Status:</span>
            <strong className="highlight-amber">{landingStatus || 'DESCENT IN PROGRESS'}</strong>
          </div>
          <div className="mission-info-row">
            <span>Survivors Recorded:</span>
            <strong>{recordedSurvivorsCount}</strong>
          </div>
        </div>
      );
    }

    // 5. During Complete (Stage 12: COMPLETE)
    if (currentStageNum === 12) {
      return (
        <div className="mission-info-banner">
          <div className="mission-info-row">
            <span>Final Duration:</span>
            <strong className="highlight-green">{formatElapsed(elapsed)}</strong>
          </div>
          <div className="mission-info-row">
            <span>Total Survivors:</span>
            <strong className="highlight-green">{recordedSurvivorsCount}</strong>
          </div>
          <div className="mission-info-row">
            <span>Completion Status:</span>
            <strong className="highlight-green">MISSION COMPLETED</strong>
          </div>
        </div>
      );
    }

    // Default intermediate states (e.g. ARMING, TAKEOFF - Stages 4, 5)
    return (
      <div className="mission-info-banner">
        <div className="mission-info-row">
          <span>Current Stage:</span>
          <strong className="highlight-cyan">{activeStageName}</strong>
        </div>
        <div className="mission-info-row">
          <span>Status:</span>
          <strong className="highlight-cyan">{stageStatus || overallState}</strong>
        </div>
      </div>
    );
  }

  // ── Mission Status Summary at Bottom ──────────────────────────────────────
  function renderStatusSummary() {
    if (currentStageNum >= 7 && currentStageNum <= 10) {
      return (
        <div className="mission-operator-action">
          <div className="operator-status-banner recovery">
            AUTOMATED RECOVERY IN PROGRESS
          </div>
        </div>
      );
    }
    if (currentStageNum === 11) {
      return (
        <div className="mission-operator-action">
          <div className="operator-status-banner landing">
            LANDING IN PROGRESS
          </div>
        </div>
      );
    }
    if (currentStageNum === 12 || overallState === 'COMPLETE') {
      return (
        <div className="mission-operator-action">
          <div className="operator-status-banner completed">
            ✓ MISSION COMPLETED
          </div>
        </div>
      );
    }
    return null;
  }

  return (
    <section className="panel" aria-label="Mission sequence" id="missionPanel">
      <div className="ph">
        <span>Mission Sequence</span>
        <div className="mission-progress-wrap">
          <div className="mission-progress-bar" title={`${progressPercent}% completed`}>
            <div className="mission-progress-fill" style={{ width: `${progressPercent}%` }} />
          </div>
          <span className="tg" id="stepCount">
            {completedCount} / {totalRelevantStages}
          </span>
        </div>
      </div>

      <div className="pb mission-panel-body">
        {/* Adaptive Stage Information Banner */}
        {renderInfoBanner()}

        {/* 12-Stage Scrollable Tracker Checklist */}
        <div className="mission-stages-container" role="list">
          {MISSION_STAGES.map((name, i) => {
            const stageNum = i + 1;
            const status = getStageStatus(i, currentStageNum, stageStatus, overallState, stagesStatus, recoveryPath);
            const isActive = status === 'ACTIVE';
            const isCompleted = status === 'COMPLETED';
            const isFailed = status === 'FAILED';

            return (
              <div
                key={name}
                className={`sequence-row${isActive ? ' active' : ''}${isCompleted ? ' completed' : ''}${isFailed ? ' failed' : ''}`}
                id={`stage${stageNum}`}
                role="listitem"
              >
                <i className="chk" aria-hidden="true" />
                <span className={`sequence-number${isActive ? ' active' : ''}`}>{stageNum}</span>
                <span className="sequence-name" title={name}>{name.replace(/_/g, ' ')}</span>
                <span className={`sequence-note st-${status}`}>{status}</span>
              </div>
            );
          })}
        </div>

        {/* Informational Recovery/Landing/Complete Status Banner if applicable */}
        {renderStatusSummary()}
      </div>
    </section>
  );
}
