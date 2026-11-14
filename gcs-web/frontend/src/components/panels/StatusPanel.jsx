import React from 'react';
import useGcsStore from '../../hooks/useGcsStore.js';
import MetricRow from '../ui/MetricRow.jsx';
import AttitudeIndicator from '../instruments/AttitudeIndicator.jsx';
import BatteryBar from '../instruments/BatteryBar.jsx';
import { pad3, fmtVal, confTxt } from '../../utils/format.js';

const LOW_V  = 14.4;
const CRIT_V = 13.6;

/**
 * StatusPanel — aircraft telemetry details + attitude instrument + vehicle card.
 */
export default function StatusPanel() {
  const { config, telemetry, pose, connection } = useGcsStore();
  const isLive = config.source === 'ws';
  const { stale } = connection;

  const t = telemetry;

  // Battery bar fill class
  const batFillClass =
    t.voltage != null && t.voltage <= CRIT_V ? 'crit' :
    t.voltage != null && t.voltage <= LOW_V  ? 'warn' : '';

  const batPct = t.battPct ?? (
    t.voltage != null
      ? Math.max(0, Math.min(100, Math.round((t.voltage - CRIT_V) / (16.8 - CRIT_V) * 100)))
      : null
  );

  // Heading (Yaw) / pitch / roll display
  const hdgTxt = t.heading != null ? `Y: ${pad3(t.heading)}°` : 'Y: —';
  const pitTxt = t.pitch != null ? `P: ${Math.round(t.pitch)}°` : 'P: —';
  const rolTxt = t.roll != null ? `R: ${Math.round(t.roll)}°` : 'R: —';

  // Link quality
  const linkPct = t.link ?? (isLive ? null : 98);
  const linkFillClass = linkPct != null && linkPct < 40 ? 'crit' : linkPct != null && linkPct < 70 ? 'warn' : '';

  // Data quality indicator
  const dataColor = stale ? 'amber' : (isLive && t.mode != null ? 'green' : '');
  const dataLabel = stale ? 'STALE' : isLive ? (t.mode != null ? 'LIVE' : 'NO DATA') : 'SIM';

  // Note at bottom
  const leftNote = isLive
    ? 'GPS is unavailable indoors. Values shown only when received from the vehicle backend; "—" means no data.'
    : 'GPS is unavailable indoors. All values shown are simulated interface data, not a live aircraft link.';

  return (
    <section className="panel" aria-label="Status details">
      <div className="ph">
        <span>Status Details</span>
        <span className="tg" id="telSrc">{isLive ? 'LIVE · BACKEND' : 'SIMULATED'}</span>
      </div>
      <div className="pb">
        {/* Vehicle card */}
        <div className="vcard">
          <div className="vleft">
            <div className="badge">🛸</div>
            <BatteryBar voltage={t.voltage} pct={batPct} />
            <div className="vpct" id="vbatTxt">{batPct != null ? `${batPct}%` : '—'}</div>
          </div>
          <div className="vright">
            <div className="vname">UAV-01</div>
            <div className="vsub">{isLive ? 'LIVE LINK' : 'SIM MODE'}</div>
            <div className="vline"><span>Mode</span><strong>{t.mode ?? '—'}</strong></div>
            <div className="vline"><span>Armed</span><strong style={{ color: t.armed ? '#48B779' : '' }}>
              {t.armed == null ? '—' : t.armed ? (isLive ? 'ARMED' : 'ARMED · SIM') : 'DISARMED'}
            </strong></div>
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

        {/* Metric rows */}
        <MetricRow label="Altitude" value={fmtVal(t.altitude, 1)} unit="m" />
        <MetricRow label="Speed" value={fmtVal(t.speed, 1)} unit={t.vspeed != null ? `m/s (V: ${fmtVal(t.vspeed, 1)})` : 'm/s'} />

        {/* Battery bar */}
        <div className="srow">
          <label>Battery</label>
          <div className={`metric-value bar${batFillClass ? ' ' + batFillClass : ''}`}>
            <i className={`fill${batFillClass ? ' ' + batFillClass : ''}`}
               style={{ width: `${batPct ?? 0}%` }} />
            <span>
              <b id="voltage">{fmtVal(t.voltage, 1)}</b>
              {' V · '}
              <b id="batPct">{batPct != null ? `≈${batPct}%` : '—'}</b>
              {t.current != null ? ` · ${fmtVal(t.current, 1)} A` : ''}
            </span>
          </div>
        </div>

        {/* Link quality */}
        <div className="srow">
          <label>Link</label>
          <div className={`metric-value bar${linkFillClass ? ' ' + linkFillClass : ' green'}`}>
            <i className={`fill${linkFillClass}`}
               style={{ width: `${linkPct ?? 0}%` }} />
            <span id="linkValue">
              {linkPct != null ? <>{linkPct}<small>%</small></> : '—'}
            </span>
          </div>
        </div>

        <MetricRow label="Mode">
          <div className="metric-value" id="modeValue">{t.mode ?? '—'}</div>
        </MetricRow>

        {/* Attitude triple */}
        <div className="srow">
          <label>Attitude</label>
          <div className="tri">
            <div className="metric-value" id="hdgVal" title="Heading">{hdgTxt}</div>
            <div className="metric-value" id="pitVal" title="Pitch">{pitTxt}</div>
            <div className="metric-value" id="rolVal" title="Roll">{rolTxt}</div>
          </div>
        </div>

        <MetricRow label="GPS">
          <div className="metric-value muted">N/A</div>
        </MetricRow>

        <MetricRow label="Pose">
          <div className="metric-value" id="poseVal">
            {pose ? `${pose.gx?.toFixed(2)}, ${pose.gy?.toFixed(2)}` : 'N/A'}
          </div>
        </MetricRow>

        <MetricRow label="Data">
          <div className={`metric-value ${dataColor}`} id="dataVal">{dataLabel}</div>
        </MetricRow>

        <div className="left-note" id="leftNote">{leftNote}</div>
      </div>
    </section>
  );
}
