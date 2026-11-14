import React from 'react';
const LOW_V  = 14.4;
const CRIT_V = 13.6;

/**
 * BatteryBar — visual battery indicator (.vbat in HTML).
 * @param {{ voltage: number|null, pct: number|null }} props
 */
export default function BatteryBar({ voltage, pct }) {
  const p = pct ?? (voltage != null
    ? Math.max(0, Math.min(100, Math.round((voltage - CRIT_V) / (16.8 - CRIT_V) * 100)))
    : null);

  const cls =
    voltage != null && voltage <= CRIT_V ? 'crit' :
    voltage != null && voltage <= LOW_V  ? 'warn' : '';

  return (
    <div className="vbat">
      <i
        id="vbatFill"
        className={cls}
        style={{ height: p != null ? `${p}%` : '0%' }}
      />
    </div>
  );
}
