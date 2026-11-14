import React, { useRef, useState, useEffect, useCallback } from 'react';
import useGcsStore from '../../hooks/useGcsStore.js';
import { clockText } from '../../utils/format.js';

/**
 * CameraPanel — MJPEG live stream + detection overlay + controls.
 */
export default function CameraPanel() {
  const { config, detections, setAlert, addLog } = useGcsStore();
  const imgRef = useRef(null);
  const frameRef = useRef(null);
  const [camState, setCamState] = useState('off'); // 'off'|'loading'|'live'|'error'
  const [fullscreen, setFullscreen] = useState(false);
  const liveRef = useRef(false);

  const camUrl = config.camUrl;

  // ── Connect/disconnect camera on URL change ───────────────────────────────
  useEffect(() => {
    if (!camUrl) {
      liveRef.current = false;
      setCamState('off');
      setAlert('cam', 'warn', 'NO URL CONFIGURED');
      return;
    }
    liveRef.current = false;
    setCamState('loading');
    if (imgRef.current) {
      imgRef.current.src = camUrl;
    }
  }, [camUrl, setAlert]);

  const handleLoad = useCallback(() => {
    liveRef.current = true;
    setCamState('live');
    setAlert('cam', 'ok', 'CONNECTED');
  }, [setAlert]);

  const handleError = useCallback(() => {
    if (!camUrl) return;
    liveRef.current = false;
    setCamState('error');
    setAlert('cam', 'warn', 'UNAVAILABLE');
    addLog('Camera stream unavailable', 'WARN');
  }, [camUrl, setAlert, addLog]);

  // ── Fullscreen ────────────────────────────────────────────────────────────
  function toggleFullscreen() {
    if (!frameRef.current) return;
    if (!document.fullscreenElement) {
      frameRef.current.requestFullscreen().then(() => setFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setFullscreen(false)).catch(() => {});
    }
  }

  useEffect(() => {
    const handler = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  // ── Detection boxes ───────────────────────────────────────────────────────
  const boxes = camState === 'live' ? (detections ?? []) : [];

  const camTagTxt =
    camState === 'loading' ? 'CONNECTING…' :
    camState === 'error'   ? 'STREAM ERROR' :
    camState === 'off'     ? 'NO URL' : '';

  return (
    <section className="panel camsplit" aria-label="Camera feed">
      <div className="ph">
        <span>Live Camera</span>
        <span className="tg" id="camTag">
          {camState === 'live' ? '' : camTagTxt}
        </span>
        <button
          className="b"
          type="button"
          onClick={toggleFullscreen}
          style={{ marginLeft: 'auto', height: 17, padding: '0 6px', fontSize: 10 }}
          title="Toggle fullscreen"
        >
          {fullscreen ? '⊠' : '⊡'}
        </button>
      </div>

      <div className="camera-frame" ref={frameRef}>
        {/* MJPEG stream image — always present so events fire */}
        <img
          ref={imgRef}
          id="cameraFeed"
          alt="Camera feed"
          style={{ display: camState === 'live' ? 'block' : 'none' }}
          onLoad={handleLoad}
          onError={handleError}
        />

        {/* Offline overlay */}
        {camState !== 'live' && (
          <div className="cam-off" id="camOff">
            {camState === 'loading' && <span>Connecting to<br />{camUrl}</span>}
            {camState === 'error'   && <span>Stream unavailable<br />{camUrl}</span>}
            {camState === 'off'     && <span>No camera URL configured.<br />Set in Config → Camera</span>}
          </div>
        )}

        {/* Camera timestamp stamp */}
        {camState === 'live' && (
          <div className="camera-stamp" id="cameraStamp">{clockText()}</div>
        )}

        {/* Detection bounding boxes */}
        <div id="detLayer" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          {boxes.map((b, i) => (
            <div
              key={i}
              className="det"
              style={{
                left:   `${b.x * 100}%`,
                top:    `${b.y * 100}%`,
                width:  `${b.w * 100}%`,
                height: `${b.h * 100}%`,
              }}
            >
              {(b.label ?? 'survivor')}
              {b.conf != null ? ` ${Math.round(b.conf <= 1 ? b.conf * 100 : b.conf)}%` : ''}
            </div>
          ))}
        </div>

        {/* Camera mode & sample label */}
        <div className="camera-bottom">
          <span id="cameraMode">
            {camState === 'live' ? 'LIVE' : camState === 'loading' ? 'CONNECTING' : 'DISCONNECTED'}
          </span>
        </div>
      </div>
    </section>
  );
}
