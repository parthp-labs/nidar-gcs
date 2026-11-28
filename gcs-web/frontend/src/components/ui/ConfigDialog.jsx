import React, { useRef } from 'react';
import useGcsStore from '../../hooks/useGcsStore.js';

const GRID_OPTIONS = ['0.25', '0.5', '1.0'];

/**
 * ConfigDialog — settings panel (matches cfgDlg in HTML).
 * @param {{ open: boolean, onClose: () => void }} props
 */
export default function ConfigDialog({ open, onClose }) {
  const store = useGcsStore();
  const { config, map, connection, mission, addLog, showToast, setConfig, setAlert } = store;

  const wsUrlRef  = useRef(null);
  const camUrlRef = useRef(null);
  const gridRef   = useRef(null);
  const showGridRef   = useRef(null);
  const showLabelsRef = useRef(null);
  const dimMapRef     = useRef(null);
  const takeoffAltRef = useRef(null);
  const durationRef   = useRef(null);

  const isMissionRunning =
    (mission.stage >= 4 && mission.stage <= 10) ||
    mission.state === 'ACTIVE' ||
    mission.state === 'ABORTING' ||
    mission.state === 'RECOVERY';

  if (!open) return null;

  function handleApply() {
    const nextConfig = {
      source:      'ws',
      wsUrl:       wsUrlRef.current?.value.trim() || config.wsUrl,
      camUrl:      camUrlRef.current?.value.trim() || config.camUrl,
      gridSpacing: gridRef.current?.value || config.gridSpacing,
      showGrid:    showGridRef.current?.checked ?? config.showGrid,
      showLabels:  showLabelsRef.current?.checked ?? config.showLabels,
      dimMap:      dimMapRef.current?.checked ?? config.dimMap,
      ...(isMissionRunning
        ? {}
        : {
            takeoffAltitudeM: parseFloat(takeoffAltRef.current?.value) || 1.2,
            missionDurationSec: parseInt(durationRef.current?.value, 10) || 300,
          }),
    };

    setConfig(nextConfig);
    addLog('Settings applied');
    showToast('Settings applied');
    onClose();
  }


  const wsState = connection.wsState;
  const connLabel =
    wsState === 'open'       ? 'CONNECTED' :
    wsState === 'connecting' ? 'CONNECTING…' :
    wsState === 'error'      ? 'ERROR' :
                               'NOT CONNECTED';

  return (
    <dialog open aria-label="Configuration">
      <div className="ph">
        <span>Config</span>
        <span className="tg" id="connStatus">{connLabel}</span>
        <button className="x" onClick={onClose} type="button" aria-label="Close">✕</button>
      </div>
      <div className="pb">
        <div className="cfg">
          {/* Data source */}
          <fieldset>
            <legend>Data source / connection</legend>
            <label className="field">
              WebSocket URL
              <input ref={wsUrlRef} type="text" spellCheck="false" defaultValue={config.wsUrl} />
            </label>
            <p className="hint2">
              Accepts JSON messages: telemetry, pose, survivor, detections, map, mission, ack, alert.
            </p>
          </fieldset>

          {/* Camera */}
          <fieldset>
            <legend>Camera</legend>
            <label className="field">
              Stream URL (MJPEG)
              <input ref={camUrlRef} type="text" spellCheck="false"
                     defaultValue={config.camUrl} placeholder="http://host:8080/stream" />
            </label>
          </fieldset>

          {/* Map / display */}
          <fieldset>
            <legend>Map / display</legend>
            <label className="field">
              Grid spacing
              <select ref={gridRef} defaultValue={config.gridSpacing}>
                {GRID_OPTIONS.map((v) => (
                  <option key={v} value={v}>{v} m</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Show grid overlay (nominal)</span>
              <input ref={showGridRef} type="checkbox" defaultChecked={config.showGrid} />
            </label>
            <label className="field">
              <span>Show cell labels</span>
              <input ref={showLabelsRef} type="checkbox" defaultChecked={config.showLabels} />
            </label>
            <label className="field">
              <span>Dim map image</span>
              <input ref={dimMapRef} type="checkbox" defaultChecked={config.dimMap} />
            </label>
          </fieldset>

          {/* Mission Configuration (Locked once mission starts) */}
          <fieldset>
            <legend>Mission Configuration {isMissionRunning ? '(LOCKED · MISSION IN PROGRESS)' : ''}</legend>
            <label className="field">
              <span>Takeoff altitude</span>
              <input
                ref={takeoffAltRef}
                type="number"
                step="0.1"
                min="0.5"
                max="5.0"
                disabled={isMissionRunning}
                defaultValue={config.takeoffAltitudeM ?? 1.2}
                style={{ width: '58%', background: '#000', border: '1px solid #9a9a9a', color: '#eee', padding: '3px 5px', font: '10.5px var(--mono)' }}
              />
            </label>
            <label className="field">
              <span>Mission duration (seconds)</span>
              <input
                ref={durationRef}
                type="number"
                step="10"
                min="30"
                max="1800"
                disabled={isMissionRunning}
                defaultValue={config.missionDurationSec ?? 300}
                style={{ width: '58%', background: '#000', border: '1px solid #9a9a9a', color: '#eee', padding: '3px 5px', font: '10.5px var(--mono)' }}
              />
            </label>
            {isMissionRunning && (
              <p className="hint2" style={{ color: '#f87171' }}>
                ⚠ Mission execution in progress. Target altitude and competition duration cannot be altered.
              </p>
            )}
          </fieldset>

          {/* Map info */}
          <fieldset>
            <legend>Map info</legend>
            <table className="tbl">
              <tbody>
                <tr><th>Source</th><td>{map.source}</td></tr>
                <tr><th>Grid</th><td>{map.cols}×{map.rows} cells</td></tr>
                <tr><th>Resolution</th><td>{config.gridSpacing} m / cell (nominal)</td></tr>
                <tr><th>Pose</th><td id="miPose">{store.pose ? `${store.pose.gx?.toFixed(2)}, ${store.pose.gy?.toFixed(2)}` : 'N/A'}</td></tr>
                <tr><th>SLAM</th><td>NOT CONNECTED</td></tr>
              </tbody>
            </table>
          </fieldset>
        </div>
        <p style={{ margin: '8px 0 0' }}>
          <button className="b act" onClick={handleApply} type="button" style={{ width: 220 }}>
            Apply and connect
          </button>
        </p>
      </div>
    </dialog>
  );
}

