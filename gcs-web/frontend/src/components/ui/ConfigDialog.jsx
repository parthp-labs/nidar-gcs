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

  const srcRef    = useRef(null);
  const wsUrlRef  = useRef(null);
  const camUrlRef = useRef(null);
  const gridRef   = useRef(null);
  const showGridRef   = useRef(null);
  const showLabelsRef = useRef(null);
  const dimMapRef     = useRef(null);

  if (!open) return null;

  function handleApply() {
    if (mission.state === 'ACTIVE') {
      const nextSrc = srcRef.current.value;
      if ((nextSrc === 'ws') !== (config.source === 'ws')) {
        showToast('Stop the mission before changing data source');
        return;
      }
    }

    const nextConfig = {
      source:      srcRef.current.value,
      wsUrl:       wsUrlRef.current.value.trim(),
      camUrl:      camUrlRef.current.value.trim(),
      gridSpacing: gridRef.current.value,
      showGrid:    showGridRef.current.checked,
      showLabels:  showLabelsRef.current.checked,
      dimMap:      dimMapRef.current.checked,
    };

    setConfig(nextConfig);
    // useWebSocket Effect 2 reacts to config.source / config.wsUrl changes
    // and handles connect/disconnect automatically — no manual call needed here.

    addLog('Settings applied · source ' + nextConfig.source.toUpperCase());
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
              Source
              <select ref={srcRef} defaultValue={config.source}>
                <option value="sim">SIM (built-in demo)</option>
                <option value="ws">LIVE (WebSocket backend)</option>
              </select>
            </label>
            <label className="field">
              WebSocket URL
              <input ref={wsUrlRef} type="text" spellCheck="false" defaultValue={config.wsUrl} />
            </label>
            <p className="hint2">
              LIVE accepts JSON messages: telemetry, pose, survivor, detections, map, mission, ack, alert.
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
