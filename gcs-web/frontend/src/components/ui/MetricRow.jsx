import React from 'react';
/**
 * MetricRow — a labelled metric display row (.srow + .metric-value).
 *
 * @param {{
 *   label: string,
 *   value?: string|number|null,
 *   unit?: string,
 *   color?: string,
 *   bar?: boolean,
 *   fillPct?: number,
 *   fillClass?: string,
 *   children?: React.ReactNode,
 *   title?: string,
 * }} props
 */
export default function MetricRow({
  label,
  value,
  unit = '',
  color = '',
  bar = false,
  fillPct = 0,
  fillClass = '',
  children,
  title,
}) {
  const display = value == null ? '—' : String(value);

  return (
    <div className="srow">
      <label>{label}</label>
      {children ? (
        children
      ) : (
        <div
          className={`metric-value${color ? ' ' + color : ''}${bar ? ' bar' : ''}`}
          title={title}
        >
          {bar && (
            <i className={`fill${fillClass ? ' ' + fillClass : ''}`}
               style={{ width: `${Math.max(0, Math.min(100, fillPct))}%` }} />
          )}
          <span>
            <b>{display}</b>
            {value != null && unit ? ` ${unit}` : ''}
          </span>
        </div>
      )}
    </div>
  );
}
