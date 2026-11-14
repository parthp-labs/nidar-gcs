import React from 'react';
import useGcsStore from '../../hooks/useGcsStore.js';
import AttitudeIndicator from '../instruments/AttitudeIndicator.jsx';
import BatteryBar from '../instruments/BatteryBar.jsx';
import { formatElapsed } from '../../utils/format.js';

const LOW_V  = 14.4;
const CRIT_V = 13.6;

/**
 * UnmannedSystemsPanel — UAV card + Attitude indicator (artificial horizon).
 * Matches the original nidar_gcs.html lower panel layout.
 */
export default function UnmannedSystemsPanel() {
  const { config, telemetry, mission } = useGcsStore();
  const isLive = config.source === 'ws';
  const t = telemetry;
  const { state: mState, elapsed } = mission;

  const batPct = t.battPct ?? (
    t.voltage != null
      ? Math.max(0, Math.min(100, Math.round((t.voltage - CRIT_V) / (16.8 - CRIT_V) * 100)))
      : null
  );

  return (
    <section className="panel panel-unmanned" aria-label="Unmanned systems">
      <div className="ph">
        <span>Unmanned Systems</span>
        <span className="tg" id="modeTag">{isLive ? 'LIVE LINK' : 'SIM MODE'}</span>
      </div>
      <div className="pb">
        <div className="vcard">
          <div className="vleft">
            <div className="badge">🛸</div>
            <BatteryBar voltage={t.voltage} pct={batPct} />
            <span className="vpct" id="vbatTxt">{batPct != null ? `${batPct}%` : '—'}</span>
          </div>
          <div className="vright">
            <div className="vname">UAV-01</div>
            <div className="vsub">Indoor Search &amp; Mapping</div>
            <div className="vline">
              <span>Armed status</span>
              <strong id="armedState" style={{ color: t.armed ? '#48B779' : '' }}>
                {t.armed == null ? '—' : t.armed ? (isLive ? 'ARMED' : 'ARMED · SIM') : 'DISARMED'}
              </strong>
            </div>
            <div className="vline">
              <span>Mission time</span>
              <strong id="missionElapsed">
                {mState === 'ACTIVE' || elapsed > 0 ? formatElapsed(elapsed) : '00:00'}
              </strong>
            </div>
            <div className="instrument">
              <AttitudeIndicator
                pitch={t.pitch}
                roll={t.roll}
                heading={t.heading}
                mode={t.mode}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
