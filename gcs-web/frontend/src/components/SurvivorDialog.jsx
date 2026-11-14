import React from 'react';
import useGcsStore from '../hooks/useGcsStore.js';
import { cellName, confTxt } from '../utils/format.js';

/**
 * SurvivorDialog — full survivor detail table (matches svDlg in HTML).
 * @param {{ open: boolean, onClose: () => void }} props
 */
export default function SurvivorDialog({ open, onClose }) {
  const { survivors, map } = useGcsStore();
  const { cols, rows } = map;

  if (!open) return null;

  const locCount = survivors.filter((s) => s.loc).length;

  return (
    <dialog open aria-label="Survivor detail">
      <div className="ph">
        <span>Survivors · Detection and Localisation</span>
        <span className="tg" id="svCount">{locCount} / {survivors.length} LOCALISED</span>
        <button className="x" type="button" onClick={onClose} aria-label="Close">✕</button>
      </div>
      <div className="pb">
        <table className="tbl">
          <thead>
            <tr>
              <th>ID</th>
              <th>Grid cell</th>
              <th>Coord (cell units)</th>
              <th>Detection</th>
              <th>Localisation</th>
              <th>Confidence</th>
              <th>Last seen</th>
            </tr>
          </thead>
          <tbody id="survBody">
            {survivors.map((s) => (
              <tr key={s.id}>
                <td>{s.id}</td>
                <td>{s.loc ? cellName(s.gx, s.gy, cols, rows) : '—'}</td>
                <td>{s.loc ? `${s.gx.toFixed(2)}, ${s.gy.toFixed(2)}` : '—'}</td>
                <td>{s.det ? 'DETECTED' : 'NOT DETECTED'}</td>
                <td>{s.loc ? 'LOCALISED' : 'NOT LOCALISED'}</td>
                <td>{confTxt(s.conf)}</td>
                <td>{s.seen ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="hint2">
          Entries update only from backend survivor events (<code>type:"survivor"</code>).
          There is no manual tagging: the mission is autonomous.
        </p>
      </div>
    </dialog>
  );
}
