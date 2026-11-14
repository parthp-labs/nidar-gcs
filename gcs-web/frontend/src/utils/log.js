/**
 * Log entry helpers + localStorage persistence.
 * Mirrors the log store from nidar_gcs.html.
 */

import { clockText } from './format.js';

const STORAGE_KEY = 'nidarLogs';
const MAX_LOGS = 500;

/** @typedef {'INFO'|'WARN'|'ERROR'} LogLevel */

/**
 * @typedef {Object} LogEntry
 * @property {string} s   timestamp string
 * @property {LogLevel} l level
 * @property {string} m   message
 */

/**
 * Load persisted logs from localStorage.
 * @returns {LogEntry[]}
 */
export function loadLogs() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
  } catch {
    return [];
  }
}

/**
 * Persist logs to localStorage.
 * @param {LogEntry[]} logs
 */
export function saveLogs(logs) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
  } catch {
    // ignore storage errors
  }
}

/**
 * Prepend a new entry and trim to MAX_LOGS.
 * @param {LogEntry[]} logs
 * @param {string} msg
 * @param {LogLevel} [level]
 * @returns {LogEntry[]}
 */
export function appendLog(logs, msg, level = 'INFO') {
  const entry = { s: clockText(), l: level, m: msg };
  const next = [entry, ...logs].slice(0, MAX_LOGS);
  saveLogs(next);
  return next;
}

/**
 * Export logs as plain text.
 * @param {LogEntry[]} logs
 */
export function exportLogs(logs) {
  const text = [...logs]
    .reverse()
    .map((e) => `${e.s}  [${e.l}]  ${e.m}`)
    .join('\n');
  const blob = new Blob([text], { type: 'text/plain' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'nidar_gcs_log.txt';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
