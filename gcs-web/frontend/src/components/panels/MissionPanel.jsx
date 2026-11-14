import React from 'react';
import useGcsStore from '../../hooks/useGcsStore.js';
import { formatElapsed } from '../../utils/format.js';

const STEP_NAMES = [
  'Launch & initialise',
  'Explore maze',
  'Locate survivors',
  'Return & exit',
];

function stepNote(index, stage, state) {
  if (index + 1 < stage)  return 'COMPLETE';
  if (index + 1 === stage) {
    if (state === 'ABORTED' || state === 'FAILED') return state;
    if (state === 'ACTIVE')  return 'ACTIVE';
    if (state === 'COMPLETE') return 'COMPLETE';
    return 'READY';
  }
  return 'WAITING';
}

/**
 * MissionPanel — mission sequence steps + progress.
 */
export default function MissionPanel() {
  const { mission } = useGcsStore();
  const { state, stage, elapsed } = mission;

  const doneCount = Math.max(0, (stage ?? 1) - 1);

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

        {STEP_NAMES.map((name, i) => {
          const note = stepNote(i, stage ?? 1, state);
          const isActive = (i + 1 === (stage ?? 1)) && state === 'ACTIVE';
          return (
            <div
              key={i}
              className={`sequence-row${isActive ? ' active' : ''}`}
              id={`step${i + 1}`}
            >
              <i className="chk" />
              <span className={`sequence-number${isActive ? ' active' : ''}`}>{i + 1}</span>
              <span className="sequence-name">{name}</span>
              <span className={`sequence-note st-${note}`}>{note}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
