import React from 'react';
/**
 * StatusLed — coloured dot indicator (matches .status-led from HTML).
 * @param {{ color?: 'green'|'red'|'amber'|'grey', style?: object }} props
 */
export default function StatusLed({ color = 'grey', style }) {
  return (
    <i
      className={`status-led ${color}`}
      aria-hidden="true"
      style={style}
    />
  );
}
