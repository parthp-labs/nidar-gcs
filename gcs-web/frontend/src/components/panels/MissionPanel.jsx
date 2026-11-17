import React from 'react';
import useGcsStore from '../../hooks/useGcsStore.js';
import { formatElapsed } from '../../utils/format.js';
import * as wsClient from '../../services/wsClient.js';

const STEP_NAMES = [
  'Launch & initialise',
  'Explore maze',
  'Locate survivors',
  'Return & exit',
];

function stepNote(index, stage, state) {
  if (index + 1 < stage) return 'COMPLETE';
  if (index + 1 === stage) {
    if (state === 'ABORTED' || state === 'FAILED') return state;
    if (state === 'ACTIVE') return 'ACTIVE';
    if (state === 'COMPLETE') return 'COMPLETE';
    return 'READY';
  }
  return 'WAITING';
}

/**
 * MissionPanel — mission sequence steps, manual stage advancement & triggers.
 */
export default function MissionPanel() {
  const store = useGcsStore();
  const { mission, config, addLog, showToast, setMissionState } = store;
  const { state, stage, elapsed } = mission;

  const isLive = config.source === 'ws';
  const doneCount = Math.max(0, (stage ?? 1) - 1);

  function sendSequenceCommand(action, stageNum) {
    const cmdObj = { type: 'command', cmd: 'sequence', action };
    if (typeof stageNum === 'number') {
      cmdObj.stage = stageNum;
    }

    if (isLive) {
      const sent = wsClient.send(cmdObj);
      if (sent) {
        addLog(`Sequence command: ${action}${stageNum ? ` (Stage ${stageNum})` : ''}`, 'INFO');
      } else {
        addLog(`Sequence command failed (no link): ${action}`, 'WARN');
        showToast('No WebSocket connection');
      }
    } else {
      // In SIM mode
      if (action === 'next') {
        setMissionState({ stage: Math.min(STEP_NAMES.length, (stage ?? 1) + 1), state: 'ACTIVE' });
      } else if (action === 'reset') {
        setMissionState({ stage: 1, state: 'READY' });
      } else if (action === 'step') {
        setMissionState({ stage: stageNum, state: 'ACTIVE' });
      }
      addLog(`[SIM] Sequence command: ${action}${stageNum ? ` (Stage ${stageNum})` : ''}`, 'INFO');
    }
  }

  function handleNextStage() {
    sendSequenceCommand('next');
  }

  function handleReset() {
    sendSequenceCommand('reset');
  }

  function handleRunStage(stageNum) {
    sendSequenceCommand('step', stageNum);
  }

  return (
    <section className="panel" aria-label="Mission sequence">
      <div className="ph">
        <span>Mission Sequence</span>
        <span className="tg" id="stepCount">{doneCount} / {STEP_NAMES.length}</span>
      </div>
      <div className="pb">
        {/* Elapsed time */}
        <div className="state-meta" style={{ marginBottom: 6 }}>
          <span>Elapsed</span>
          <strong id="missionElapsed" style={{ fontFamily: 'monospace' }}>
            {state === 'ACTIVE' || elapsed > 0 ? formatElapsed(elapsed) : '—'}
          </strong>
        </div>

        {/* Sequence Actions: Next Stage & Reset */}
        <div className="seq-action-row">
          <button
            className="b act"
            type="button"
            onClick={handleNextStage}
            title="Advance to next mission stage"
          >
            Next Stage ▶
          </button>
          <button
            className="b"
            type="button"
            onClick={handleReset}
            title="Reset mission sequence to stage 1"
          >
            Reset ↺
          </button>
        </div>

        {/* Stages 1 to 4 with individual Run buttons */}
        {STEP_NAMES.map((name, i) => {
          const stageIndex = i + 1;
          const note = stepNote(i, stage ?? 1, state);
          const isActive = (stageIndex === (stage ?? 1)) && state === 'ACTIVE';

          return (
            <div
              key={i}
              className={`sequence-row${isActive ? ' active' : ''}`}
              id={`step${stageIndex}`}
            >
              <i className="chk" />
              <span className={`sequence-number${isActive ? ' active' : ''}`}>{stageIndex}</span>
              <span className="sequence-name">{name}</span>
              <span className={`sequence-note st-${note}`}>{note}</span>
              <button
                type="button"
                className="b-step-run"
                onClick={() => handleRunStage(stageIndex)}
                title={`Trigger Stage ${stageIndex}`}
              >
                ▶ Run
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
