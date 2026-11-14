import React, { useEffect, useState } from 'react';
import useGcsStore from '../hooks/useGcsStore.js';
import StatusLed from './ui/StatusLed.jsx';
import { clockText, pad } from '../utils/format.js';

/**
 * Titlebar — macOS-style top bar with status indicators and clock.
 * Mirrors the .titlebar element from nidar_gcs.html.
 */
export default function Titlebar() {
  const { config, telemetry, connection } = useGcsStore();
  const isLive = config.source === 'ws';
  const { linkState } = connection;

  const [clock, setClock] = useState(clockText());
  useEffect(() => {
    const id = setInterval(() => setClock(clockText()), 1000);
    return () => clearInterval(id);
  }, []);

  // Link LED/text
  const linkLedColor =
    linkState === 'ok'   ? 'green' :
    linkState === 'lost' ? 'red'   : 'amber';
  const linkText =
    linkState === 'ok'   ? 'LINK OK' :
    linkState === 'lost' ? 'LINK LOST' : 'NO LINK';

  // Armed status
  const armedColor = telemetry.armed ? 'green' : (telemetry.armed === false ? 'red' : 'grey');
  const armedText  =
    telemetry.armed == null ? 'DISARMED' :
    telemetry.armed         ? (isLive ? 'ARMED' : 'SIM ACTIVE') :
                              'DISARMED';

  // Mode tag
  const modeColor = isLive ? 'green' : 'amber';
  const modeText  = isLive ? 'LIVE' : 'SIM';

  return (
    <header className={`titlebar${isLive ? ' live' : ''}`}>
      <span className="lights" aria-hidden="true">
        <i /><i /><i />
      </span>
      <span className="ttl">NIDAR AirMouse Ground Control Station</span>

      <div className="top-status" aria-label="Connection status">
        <span id="linkTop">
          <StatusLed color={linkLedColor} />
          {linkText}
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

        <span id="modeTop">
          <StatusLed color={modeColor} />
          {modeText}
        </span>

        <span className="clock" id="clock">{clock}</span>
      </div>
    </header>
  );
}
