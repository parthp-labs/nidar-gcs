import React, { useEffect, useState } from 'react';
import useGcsStore from '../hooks/useGcsStore.js';
import StatusLed from './ui/StatusLed.jsx';
import { clockText } from '../utils/format.js';

/**
 * Titlebar — top bar with centralized live connection status pill and clock.
 */
export default function Titlebar() {
  const { config, telemetry, connection } = useGcsStore();
  const isLive = config.source === 'ws';
  const { linkState, stale, wsState } = connection;

  const [clock, setClock] = useState(clockText());
  useEffect(() => {
    const id = setInterval(() => setClock(clockText()), 1000);
    return () => clearInterval(id);
  }, []);

  // Centralized Live Connection Status Pill
  let pillClass = 'amber';
  let pillText = 'SIMULATION';
  let pillLedColor = 'amber';

  if (isLive) {
    if (wsState === 'connecting') {
      pillClass = 'amber';
      pillText = 'LIVE: CONNECTING...';
      pillLedColor = 'amber';
    } else if (linkState === 'ok' && !stale) {
      pillClass = 'green';
      pillText = 'LIVE: CONNECTED';
      pillLedColor = 'green';
    } else if (linkState === 'ok' && stale) {
      pillClass = 'amber';
      pillText = 'LIVE: STALE';
      pillLedColor = 'amber';
    } else {
      pillClass = 'red';
      pillText = 'LIVE: LINK LOST';
      pillLedColor = 'red';
    }
  }

  // Armed status
  const armedColor = telemetry.armed ? 'green' : (telemetry.armed === false ? 'red' : 'grey');
  const armedText = telemetry.armed ? 'ARMED' : 'DISARMED';

  return (
    <header className={`titlebar${isLive ? ' live' : ''}`}>
      <span className="lights" aria-hidden="true">
        <i /><i /><i />
      </span>
      <span className="ttl">NIDAR AirMouse Ground Control Station</span>

      <div className="top-status" aria-label="Connection status">
        <span className={`status-pill ${pillClass}`} id="connStatusPill">
          <StatusLed color={pillLedColor} />
          {pillText}
        </span>
        <span className="top-divider" />

        <span id="flightStatus">
          <StatusLed color={armedColor} />
          {armedText}
        </span>
        <span className="top-divider" />

        <span className="gps-label">
          <StatusLed color="amber" />
          GPS-DENIED · INDOOR
        </span>
        <span className="top-divider" />

        <span className="clock" id="clock">{clock}</span>
      </div>
    </header>
  );
}
