/**
 * Formatting utilities — ported from nidar_gcs.html helper functions.
 */

/** Zero-pad a number to 2 digits. */
export const pad = (n) => String(n).padStart(2, '0');

/** Zero-pad heading to 3 digits. */
export const pad3 = (n) => String(Math.round(n ?? 0)).padStart(3, '0');

/** Current local clock string HH:MM:SS */
export const clockText = () => {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

/** Format elapsed seconds as MM:SS, or '--' if unavailable */
export const formatElapsed = (sec) => {
  if (sec == null || !isFinite(sec) || sec < 0) return '—';
  return `${pad(Math.floor(sec / 60))}:${pad(Math.floor(sec % 60))}`;
};


/**
 * Convert normalised grid coordinates to cell name, e.g. (2.3, 4.7) → 'C5'
 * @param {number} gx
 * @param {number} gy
 * @param {number} cols
 * @param {number} rows
 */
export const cellName = (gx, gy, cols = 10, rows = 10) => {
  const col = Math.min(cols - 1, Math.max(0, Math.floor(gx)));
  const row = Math.min(rows - 1, Math.max(0, Math.floor(gy)));
  return `${String.fromCharCode(65 + col)}${row + 1}`;
};

/**
 * Format a confidence value (0–1 or 0–100) as a percentage string.
 * @param {number|null|undefined} conf
 */
export const confTxt = (conf) => {
  if (conf == null || !isFinite(conf)) return '—';
  return `${Math.round(conf <= 1 ? conf * 100 : conf)}%`;
};

/**
 * Format a numeric telemetry value with optional unit suffix.
 * Returns '—' for null/undefined.
 * @param {number|null|undefined} val
 * @param {number} [decimals]
 * @param {string} [unit]
 */
export const fmtVal = (val, decimals = 1, unit = '') => {
  if (val == null || !isFinite(val)) return '—';
  return `${(+val).toFixed(decimals)}${unit}`;
};
