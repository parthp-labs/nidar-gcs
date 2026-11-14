import React, { useRef, useState, useEffect, useCallback } from 'react';
import useGcsStore from '../../hooks/useGcsStore.js';
import { cellName } from '../../utils/format.js';

/**
 * MapPanel — SVG overlay map with zoom, pan, grid, survivor markers, pose arrow.
 * Mirrors the map-panel / map-stage / maze-frame logic from nidar_gcs.html exactly.
 */
export default function MapPanel() {
  const { config, map, pose, survivors } = useGcsStore();

  const stageRef = useRef(null);
  const [zoom, setZoomState] = useState(1);
  const [px, setPx] = useState(0);
  const [py, setPy] = useState(0);
  const dragRef = useRef(null);
  const zoomRef = useRef(1);

  // Keep zoomRef in sync for event handlers
  useEffect(() => { zoomRef.current = zoom; }, [zoom]);

  // ── Zoom helpers ───────────────────────────────────────────────────────────
  const clampZoom = (v) => Math.max(0.5, Math.min(4, v));
  const handleZoomIn    = () => setZoomState((z) => clampZoom(z + 0.2));
  const handleZoomOut   = () => setZoomState((z) => clampZoom(z - 0.2));
  const handleZoomReset = () => { setZoomState(1); setPx(0); setPy(0); };

  // ── Wheel zoom ─────────────────────────────────────────────────────────────
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const handler = (e) => {
      e.preventDefault();
      setZoomState((z) => clampZoom(z + (e.deltaY < 0 ? 0.1 : -0.1)));
    };
    el.addEventListener('wheel', handler, { passive: false });
    return () => el.removeEventListener('wheel', handler);
  }, []);

  // ── Pointer drag ───────────────────────────────────────────────────────────
  const onPointerDown = useCallback((e) => {
    dragRef.current = { sx: e.clientX - px, sy: e.clientY - py };
    stageRef.current?.classList.add('drag');
    stageRef.current?.setPointerCapture(e.pointerId);
  }, [px, py]);

  const onPointerMove = useCallback((e) => {
    if (!dragRef.current) return;
    setPx(e.clientX - dragRef.current.sx);
    setPy(e.clientY - dragRef.current.sy);
  }, []);

  const onPointerUp = useCallback(() => {
    dragRef.current = null;
    stageRef.current?.classList.remove('drag');
  }, []);

  // ── Keyboard navigation ────────────────────────────────────────────────────
  const onKeyDown = useCallback((e) => {
    const st = 30;
    if (e.key === '+' || e.key === '=') setZoomState((z) => clampZoom(z + 0.2));
    else if (e.key === '-') setZoomState((z) => clampZoom(z - 0.2));
    else if (e.key === '0') handleZoomReset();
    else if (e.key === 'ArrowLeft')  setPx((p) => p + st);
    else if (e.key === 'ArrowRight') setPx((p) => p - st);
    else if (e.key === 'ArrowUp')    setPy((p) => p + st);
    else if (e.key === 'ArrowDown')  setPy((p) => p - st);
    else return;
    e.preventDefault();
  }, []);

  // ── SVG overlay helpers ────────────────────────────────────────────────────
  const { cols, rows, bounds, entry, exit } = map;
  const { x0, y0, x1, y1 } = bounds;

  // Map grid coordinate → SVG coordinate (viewBox 1000×1000)
  const svgX = (g) => ((x0 + (g / cols) * (x1 - x0)) * 1000).toFixed(1);
  const svgY = (g) => ((y0 + (g / rows) * (y1 - y0)) * 1000).toFixed(1);

  // ── Overlay SVG ────────────────────────────────────────────────────────────
  const mapCoordText = pose
    ? `POSE: ${cellName(pose.gx, pose.gy, cols, rows)} (${pose.gx.toFixed(2)}, ${pose.gy.toFixed(2)}) HDG ${Math.round(pose.heading)}°`
    : 'POSE: —';

  const scaleWidth = Math.max(12, Math.round(
    (stageRef.current?.offsetWidth ?? 300) * zoom * (x1 - x0) / cols
  ));

  return (
    <section className="panel map-panel" aria-label="Map" tabIndex={-1} onKeyDown={onKeyDown}>
      <div className="ph">
        <span>Navigation Map</span>
        <span className="tg" id="mapSrc">SRC: {map.source}</span>
        <span className="tg" id="mapState" style={{ marginLeft: 4 }}>{map.image ? 'MAP LIVE' : 'STATIC DEMO'}</span>
      </div>

      <div
        className={`map-stage${config.showGrid ? '' : ' nogrid'}`}
        ref={stageRef}
        tabIndex={0}
        aria-label="Map view — drag to pan, scroll to zoom"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {/* Map zoom/pan container */}
        <div
          className="maze-frame"
          id="mazeFrame"
          style={{
            '--zoom': zoom.toFixed(2),
            '--px': `${px}px`,
            '--py': `${py}px`,
          }}
        >
          {map.image ? (
            <img
              className={`maze-image${config.dimMap ? '' : ' nodim'}`}
              id="mazeImage"
              src={map.image}
              alt="Arena map"
              draggable={false}
            />
          ) : (
            /* Placeholder grid background when no image */
            <div
              style={{
                width: '100%', height: '100%',
                background: '#0d0f11',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: '#444', fontSize: 11, fontFamily: 'monospace',
              }}
            >
              MAP NOT AVAILABLE
            </div>
          )}

          {/* SVG overlay */}
          <svg
            className="ov"
            id="mapOv"
            viewBox="0 0 1000 1000"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Grid lines */}
            {config.showGrid && (
              <g stroke="#428BC4" strokeOpacity="0.28" strokeWidth="1">
                {Array.from({ length: cols + 1 }, (_, i) => (
                  <line key={`v${i}`}
                    x1={svgX(i)} y1={svgY(0)}
                    x2={svgX(i)} y2={svgY(rows)} />
                ))}
                {Array.from({ length: rows + 1 }, (_, j) => (
                  <line key={`h${j}`}
                    x1={svgX(0)} y1={svgY(j)}
                    x2={svgX(cols)} y2={svgY(j)} />
                ))}
              </g>
            )}

            {/* Cell labels */}
            {config.showLabels && (
              <g fill="#9AA6B2" fontSize="16" textAnchor="middle">
                {Array.from({ length: cols }, (_, i) => (
                  <text key={`cl${i}`} x={svgX(i + 0.5)} y={+svgY(0) - 8}>
                    {String.fromCharCode(65 + i)}
                  </text>
                ))}
                {Array.from({ length: rows }, (_, j) => (
                  <text key={`rl${j}`} x={+svgX(0) - 14} y={+svgY(j + 0.5) + 5}>
                    {j + 1}
                  </text>
                ))}
              </g>
            )}

            {/* Entry / exit markers */}
            {entry && (
              <>
                <rect x={+svgX(entry.gx) - 16} y={+svgY(entry.gy) - 16}
                      width="32" height="32" fill="none" stroke="#48B779" strokeWidth="3" />
                <text x={svgX(entry.gx)} y={+svgY(entry.gy) + 30}
                      fill="#48B779" fontSize="14" textAnchor="middle">ENTRY</text>
              </>
            )}
            {exit && (
              <>
                <rect x={+svgX(exit.gx) - 16} y={+svgY(exit.gy) - 16}
                      width="32" height="32" fill="none" stroke="#D94A4A" strokeWidth="3" />
                <text x={svgX(exit.gx)} y={+svgY(exit.gy) + 30}
                      fill="#D94A4A" fontSize="14" textAnchor="middle">EXIT</text>
              </>
            )}

            {/* Survivor markers */}
            {survivors.filter((s) => s.loc).map((s) => (
              <g key={s.id}>
                <circle
                  cx={svgX(s.gx)} cy={svgY(s.gy)} r="13"
                  fill="#48B77933" stroke="#48B779" strokeWidth="3"
                />
                <text
                  x={svgX(s.gx)} y={+svgY(s.gy) - 18}
                  fill="#E1E5E9" fontSize="15" fontWeight="700" textAnchor="middle"
                >
                  {s.id}
                </text>
              </g>
            ))}

            {/* Pose arrow */}
            {pose && (
              <g transform={`translate(${svgX(pose.gx)} ${svgY(pose.gy)}) rotate(${+pose.heading || 0})`}>
                <polygon
                  points="0,-17 12,13 0,7 -12,13"
                  fill="#428BC4" stroke="#fff" strokeWidth="2"
                />
              </g>
            )}
          </svg>
        </div>

        {/* Zoom controls */}
        <div className="mbtns" onPointerDown={(e) => e.stopPropagation()}>
          <button className="mb" id="zoomIn"    onClick={handleZoomIn}    title="Zoom in">+</button>
          <button className="mb" id="zoomOut"   onClick={handleZoomOut}   title="Zoom out">−</button>
          <button className="mb" id="zoomReset" onClick={handleZoomReset} title="Reset view" style={{ fontSize: 12 }}>⌂</button>
        </div>

        {/* Map info caption */}
        <div className="mcap" id="mapCap">
          <span id="mapGridTxt">{config.gridSpacing} m</span> grid
          <br />
          {cols}×{rows} cells
        </div>

        {/* Scale bar */}
        <div className="scale">
          <i id="scaleLine" style={{ width: `${scaleWidth}px` }} />
          <span id="scaleTxt">{config.gridSpacing} m</span>
        </div>

        {/* Bottom overlay */}
        <div className="map-overlay">
          <span className="map-coords" id="mapCoords">{mapCoordText}</span>
          <span className="zoom-level" id="zoomLabel">ZOOM {Math.round(zoom * 100)}%</span>
          <span id="mapUpd" style={{ color: 'var(--dim)' }}>—</span>
        </div>
      </div>
    </section>
  );
}
