import React, { useState } from 'react';
import useGcsStore from '../../hooks/useGcsStore.js';
import SurvivorDialog from '../SurvivorDialog.jsx';
import { cellName, confTxt } from '../../utils/format.js';

/**
 * SurvivorPanel — survivor list with status badges.
 */
export default function SurvivorPanel() {
  const { survivors, map } = useGcsStore();
  const [dlgOpen, setDlgOpen] = useState(false);

  const foundCount = survivors.filter((s) => s.loc).length;
  const { cols, rows } = map;

  return (
    <>
      <section className="panel" aria-label="Survivor locations" id="survivorPanel" tabIndex={-1}>
        <div className="ph">
          <span>Survivors</span>
          <span className="tg" id="survivorCount">{foundCount} / {survivors.length} FOUND</span>
        </div>
        <div className="pb" id="survList">
          {survivors.map((s) => (
            <div key={s.id} className="survivor-row">
              <span className="survivor-id">{s.id}</span>
              <span className="survivor-coord">
                Grid {s.loc ? cellName(s.gx, s.gy, cols, rows) : '—'}
              </span>
              <span className={`survivor-status${s.loc ? ' found' : s.det ? ' det' : ''}`}>
                {s.loc
                  ? `LOCALISED${s.conf != null ? ' ' + confTxt(s.conf) : ''}`
                  : s.det
                  ? 'DETECTED'
                  : 'Not located'}
              </span>
            </div>
          ))}
        </div>
        <div className="pfoot">
          <button className="b" type="button" id="svDetailBtn" onClick={() => setDlgOpen(true)}>
            Details…
          </button>
        </div>
      </section>

      <SurvivorDialog open={dlgOpen} onClose={() => setDlgOpen(false)} />
    </>
  );
}
