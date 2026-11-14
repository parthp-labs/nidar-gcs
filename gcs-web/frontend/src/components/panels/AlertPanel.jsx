import React from 'react';
import useGcsStore from '../../hooks/useGcsStore.js';

const LEVEL_CLASS = { ok: 'ok', warn: 'warn', crit: 'crit', idle: '' };

/**
 * AlertPanel — system status alert rows.
 */
export default function AlertPanel() {
  const { alerts, alertDefs } = useGcsStore();

  return (
    <section className="panel" aria-label="System alerts">
      <div className="ph">
        <span>System Alerts</span>
        <span className="tg" id="alertTag">STATUS</span>
      </div>
      <div className="pb" id="alertList" style={{ padding: 0 }}>
        {alertDefs.map(([key, label]) => {
          const a = alerts[key] ?? { level: 'idle', text: '—' };
          return (
            <div key={key} className="arow">
              <i className={`adot${a.level && a.level !== 'idle' ? ' ' + LEVEL_CLASS[a.level] : ''}`}
                 id={`ad_${key}`} />
              <span>{label}</span>
              <b id={`at_${key}`}>{a.text}</b>
            </div>
          );
        })}
      </div>
    </section>
  );
}
