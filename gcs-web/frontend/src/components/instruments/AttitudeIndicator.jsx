import React from 'react';
/**
 * AttitudeIndicator — inline SVG artificial horizon.
 * Ported directly from the nidar_gcs.html SVG instrument.
 *
 * @param {{ pitch: number|null, roll: number|null, heading: number|null, mode: string|null }} props
 */
export default function AttitudeIndicator({ pitch = 0, roll = 0, heading = 0, mode = null }) {
  const p = +(pitch ?? 0);
  const r = +(roll  ?? 0);
  const h = +(heading ?? 0);

  // Transform: rotate by -roll, translate vertically by pitch (2px per degree, clamped to ±60)
  const ty = Math.max(-60, Math.min(60, p * 2)).toFixed(1);
  const transform = `rotate(${-r} 120 75) translate(0 ${ty})`;

  const hdgTxt = `YAW ${String(Math.round(h)).padStart(3, '0')}°`;
  const pitTxt = `PIT ${Math.round(p)}°`;
  const rolTxt = `ROL ${Math.round(r)}°`;

  return (
    <svg
      viewBox="0 0 240 150"
      xmlns="http://www.w3.org/2000/svg"
      style={{ width: '100%', height: '100%', display: 'block', background: '#1a1a1a', border: '1px solid #666' }}
      aria-label="Attitude indicator"
    >
      <defs>
        <clipPath id="hz-clip">
          <rect x="0" y="0" width="240" height="150" />
        </clipPath>
      </defs>

      {/* Sky + Ground band that moves with pitch/roll */}
      <g id="hzMove" transform={transform} clipPath="url(#hz-clip)">
        {/* Sky */}
        <rect x="-300" y="-500" width="840" height="575" fill="#1a3a6e" />
        {/* Ground */}
        <rect x="-300" y="75" width="840" height="500" fill="#5c3a1a" />
        {/* Horizon line */}
        <line x1="-300" y1="75" x2="540" y2="75" stroke="#fff" strokeWidth="1.5" opacity="0.9" />
        {/* Pitch ladder — every 10° */}
        {[-30, -20, -10, 10, 20, 30].map((deg) => {
          const y = 75 - deg * 2;
          return (
            <g key={deg}>
              <line x1="80" y1={y} x2="160" y2={y} stroke="#fff" strokeWidth="0.8" opacity="0.6" />
              <text x="68" y={y + 3.5} fill="#fff" fontSize="9" textAnchor="end" opacity="0.7">{Math.abs(deg)}</text>
            </g>
          );
        })}
      </g>

      {/* Fixed overlay elements */}
      {/* Aircraft symbol */}
      <g stroke="#fff" strokeWidth="2" fill="none">
        <line x1="30"  y1="75" x2="95"  y2="75" />
        <line x1="145" y1="75" x2="210" y2="75" />
        <circle cx="120" cy="75" r="4" fill="#fff" stroke="none" />
        <line x1="120" y1="40" x2="120" y2="55" stroke="#fff" strokeWidth="1.5" opacity="0.6" />
      </g>

      {/* Roll arc */}
      <path
        d="M 65 75 A 55 55 0 0 1 175 75"
        fill="none" stroke="#fff" strokeWidth="1" opacity="0.4"
      />
      {/* Roll ticks at 10/20/30° */}
      {[-30, -20, -10, 0, 10, 20, 30].map((deg) => {
        const rad = (deg - 90) * Math.PI / 180;
        const r1 = 55, r2 = deg === 0 ? 48 : 51;
        const x1 = 120 + r1 * Math.cos(rad);
        const y1 = 75  + r1 * Math.sin(rad);
        const x2 = 120 + r2 * Math.cos(rad);
        const y2 = 75  + r2 * Math.sin(rad);
        return <line key={deg} x1={x1.toFixed(1)} y1={y1.toFixed(1)} x2={x2.toFixed(1)} y2={y2.toFixed(1)} stroke="#fff" strokeWidth="1" opacity="0.5" />;
      })}

      {/* Text overlays */}
      <text id="hzPit" x="8"   y="14" fill="#e0e0e0" fontSize="10" fontFamily="monospace">{pitTxt}</text>
      <text id="hzHdg" x="120" y="14" fill="#e0e0e0" fontSize="10" fontFamily="monospace" textAnchor="middle">{hdgTxt}</text>
      <text id="hzRol" x="8"   y="142" fill="#e0e0e0" fontSize="9" fontFamily="monospace">{rolTxt}</text>
      {mode && (
        <text id="hzMode" x="232" y="14" fill="#e0e0e0" fontSize="10" fontFamily="monospace" textAnchor="end">{mode}</text>
      )}
    </svg>
  );
}
