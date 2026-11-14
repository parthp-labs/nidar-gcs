import React, { useEffect } from 'react';
import useGcsStore from './hooks/useGcsStore.js';
import useWebSocket from './hooks/useWebSocket.js';
import useStaleness from './hooks/useStaleness.js';
import useMissionTimer from './hooks/useMissionTimer.js';

import Titlebar      from './components/Titlebar.jsx';
import BottomBar     from './components/BottomBar.jsx';
import Toast         from './components/ui/Toast.jsx';
import ControlPanel  from './components/panels/ControlPanel.jsx';
import StatusPanel   from './components/panels/StatusPanel.jsx';
import CameraPanel   from './components/panels/CameraPanel.jsx';
import MapPanel      from './components/panels/MapPanel.jsx';
import MissionPanel  from './components/panels/MissionPanel.jsx';
import SurvivorPanel from './components/panels/SurvivorPanel.jsx';
import AlertPanel    from './components/panels/AlertPanel.jsx';
import EventLogPanel from './components/panels/EventLogPanel.jsx';
import UnmannedSystemsPanel from './components/panels/UnmannedSystemsPanel.jsx';

export default function App() {
  const { config, addLog, setAlert, setMissionState } = useGcsStore();
  const isLive = config.source === 'ws';

  // ── Global hooks ────────────────────────────────────────────────────────────
  useWebSocket();      // bridges WS client ↔ store (noop when source=sim)
  useStaleness();      // monitors lastDataTs
  useMissionTimer();   // drives elapsed + SIM step logic

  // ── One-time init ───────────────────────────────────────────────────────────
  useEffect(() => {
    addLog('GCS started · source ' + config.source.toUpperCase());
    setAlert('map',     'warn', 'STATIC IMAGE (DEMO)');
    setAlert('loc',     'warn', 'NO POSE DATA');
    setAlert('mission', 'idle', '—');
    setAlert('ready',   isLive ? 'warn' : 'ok', isLive ? 'AWAITING LINK' : 'READY (SIM)');
    setAlert('abort',   isLive ? 'warn' : 'ok', isLive ? 'VIA BACKEND (NOT IMPL.)' : 'AVAILABLE (SIM)');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── dim-map CSS class on body ───────────────────────────────────────────────
  useEffect(() => {
    document.body.classList.toggle('nodim', !config.dimMap);
    document.body.classList.toggle('live',  isLive);
  }, [config.dimMap, isLive]);

  return (
    <div className="app" id="app">
      <Titlebar />

      <main className="main-grid" aria-label="Ground control dashboard">
        {/* Left column — Control and Unmanned Systems (vehicle card + horizon) */}
        <div className="leftcol">
          <ControlPanel />
          <UnmannedSystemsPanel />
        </div>

        {/* Top-right: map + camera side-by-side with alert overlay */}
        <div className="mapsplit">
          <MapPanel />
          <CameraPanel />
          <div className="camalerts">
            <AlertPanel />
          </div>
        </div>

        {/* Lower row: Status Details, Mission sequence, Survivors, Event log */}
        <StatusPanel />
        <MissionPanel />
        <SurvivorPanel />
        <EventLogPanel />
      </main>

      <BottomBar />
      <Toast />
    </div>
  );
}
