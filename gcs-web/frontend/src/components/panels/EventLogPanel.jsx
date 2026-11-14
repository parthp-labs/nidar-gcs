import React from 'react';
import useGcsStore from '../../hooks/useGcsStore.js';
import { exportLogs } from '../../utils/log.js';

/**
 * EventLogPanel — event log list with export and clear actions.
 */
export default function EventLogPanel() {
  const { logs, clearLogs } = useGcsStore();

  function handleClear() {
    if (window.confirm('Clear all stored log entries?')) clearLogs();
  }

  return (
    <section className="panel con" aria-label="Event log">
      <div className="ph">
        <span>Event Log</span>
        <span className="tg" id="logCount">{logs.length} EVENTS</span>
      </div>
      <div className="pb">
        <ul className="log-list" id="logList">
          {logs.map((e, i) => (
            <li key={i} className={`lv-${e.l}`}>
              {e.s}&nbsp;&nbsp;[{e.l}]&nbsp;&nbsp;{e.m}
            </li>
          ))}
        </ul>
      </div>
      <div className="pfoot">
        <span className="hint">Newest first · stored in this browser</span>
        <button className="b" type="button" id="logExport" onClick={() => exportLogs(logs)}>
          Export .txt
        </button>
        <button className="b" type="button" id="logClear" onClick={handleClear}>
          Clear all
        </button>
      </div>
    </section>
  );
}
