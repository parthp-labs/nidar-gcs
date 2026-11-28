/**
 * Zustand store — single source of truth for all GCS state.
 *
 * Slices:
 *   config       — user settings
 *   connection   — WS link state, staleness
 *   telemetry    — aircraft data (nullable → '—' in UI)
 *   pose         — grid position
 *   map          — map image + metadata
 *   survivors    — survivor list
 *   detections   — detection boxes
 *   mission      — mission state machine
 *   alerts       — system alert map
 *   logs         — event log entries
 *   sim          — simulation helpers
 */

import { create } from 'zustand';
import { appendLog, loadLogs } from '../utils/log.js';
import { clockText } from '../utils/format.js';

// ── Default map metadata ──────────────────────────────────────────────────────
const DEFAULT_MAP = {
  image: null,
  cols: 10,
  rows: 10,
  cell: 0.5,
  bounds: { x0: 0.058, y0: 0.072, x1: 0.896, y1: 0.909 },
  source: 'AWAITING MAP',
  entry: null,
  exit: null,
};

// ── Default alert keys ────────────────────────────────────────────────────────
const ALERT_DEFS = [
  ['ready',   'Ready for mission'],
  ['batt',    'Battery'],
  ['comms',   'Communication link'],
  ['cam',     'Camera'],
  ['map',     'Mapping'],
  ['loc',     'Localisation'],
  ['abort',   'Emergency abort'],
  ['mission', 'Mission'],
];

function defaultAlerts() {
  const m = {};
  for (const [k] of ALERT_DEFS) m[k] = { level: 'idle', text: '—' };
  return m;
}

// ── Default survivors ─────────────────────────────────────────────────────────
function defaultSurvivors() {
  return [1, 2, 3, 4, 5, 6].map((i) => ({
    id: `S-0${i}`,
    gx: null,
    gy: null,
    det: false,
    loc: false,
    conf: null,
    seen: null,
  }));
}

// ── Store ─────────────────────────────────────────────────────────────────────
const useGcsStore = create((set, get) => ({
  // ── Config ──────────────────────────────────────────────────────────────────
  config: {
    source: 'ws',
    wsUrl: import.meta.env.VITE_WS_URL || 'ws://localhost:9090/gcs',
    camUrl: import.meta.env.VITE_CAM_URL || '',
    staleTimeoutMs: parseInt(import.meta.env.VITE_STALE_TIMEOUT_MS || '3000', 10),
    gridSpacing: '0.5',
    showGrid: true,
    showLabels: true,
    dimMap: true,
    missionDurationSec: 300,
    takeoffAltitudeM: 1.2,
    ...loadConfig(),
  },

  setConfig(patch) {
    set((s) => {
      const next = { ...s.config, ...patch };
      saveConfig(next);
      return { config: next };
    });
  },


  // ── Connection ───────────────────────────────────────────────────────────────
  connection: {
    wsState: 'closed',   // 'connecting'|'open'|'closed'|'error'
    linkState: 'none',   // 'none'|'ok'|'lost'
    lastDataTs: null,    // ms epoch of last received data
    stale: false,
    seqLast: null,
    packetCount: 0,
  },

  setWsState(wsState) {
    set((s) => {
      const linkState =
        wsState === 'open'   ? 'ok'   :
        wsState === 'closed' || wsState === 'error' ? (s.connection.wsState === 'open' ? 'lost' : 'none')
                             : s.connection.linkState;
      return { connection: { ...s.connection, wsState, linkState } };
    });
  },

  setStale(stale) {
    set((s) => ({ connection: { ...s.connection, stale } }));
  },

  touchData(seq) {
    set((s) => ({
      connection: {
        ...s.connection,
        lastDataTs: Date.now(),
        stale: false,
        seqLast: seq ?? s.connection.seqLast,
        packetCount: s.connection.packetCount + 1,
      },
    }));
  },


  // ── Telemetry ────────────────────────────────────────────────────────────────
  telemetry: {
    mode:     null,
    armed:    null,
    connected: null,
    heading:  null,
    pitch:    null,
    roll:     null,
    battPct:  null,
    altitude: null,
    speed:    null,
    vspeed:   null,
    voltage:  null,
    current:  null,
    link:     null,
    armingStatus: null,
    prearmMsg:    null,
  },

  applyTelemetry(msg) {
    set((s) => {
      const t = { ...s.telemetry };
      if (msg.mode != null) t.mode = String(msg.mode);
      if (msg.armed != null) t.armed = !!msg.armed;
      if (msg.connected != null) t.connected = !!msg.connected;
      if (msg.heading != null && isFinite(+msg.heading)) t.heading = +msg.heading;
      if (msg.pitch != null && isFinite(+msg.pitch)) t.pitch = +msg.pitch;
      if (msg.roll != null && isFinite(+msg.roll)) t.roll = +msg.roll;
      if (msg.battPct != null && isFinite(+msg.battPct)) t.battPct = +msg.battPct;
      
      // Altitude
      const altVal = msg.local_altitude_m ?? msg.alt;
      if (altVal != null && isFinite(+altVal)) t.altitude = +altVal;

      // Speed (horizontal)
      const spdVal = msg.horizontal_speed_mps ?? msg.speed;
      if (spdVal != null && isFinite(+spdVal)) t.speed = +spdVal;

      // Vertical speed
      const vspdVal = msg.vertical_speed_mps ?? msg.vspeed;
      if (vspdVal != null && isFinite(+vspdVal)) t.vspeed = +vspdVal;

      // Battery voltage
      const voltVal = msg.battery_voltage_v ?? msg.voltage;
      if (voltVal != null && isFinite(+voltVal)) t.voltage = +voltVal;

      // Battery current
      const currVal = msg.battery_current_a ?? msg.current;
      if (currVal != null && isFinite(+currVal)) t.current = +currVal;

      if (msg.link != null && isFinite(+msg.link)) t.link = +msg.link;

      // Arming checks & prearm message
      if (msg.arming_checks_status != null) t.armingStatus = msg.arming_checks_status;
      if (msg.prearm_message != null) t.prearmMsg = String(msg.prearm_message);

      return { telemetry: t };
    });
    get().touchData(msg.seq ?? null);
  },

  resetTelemetry() {
    set({
      telemetry: {
        mode: null, armed: null, connected: null, heading: null,
        pitch: null, roll: null, battPct: null,
        altitude: null, speed: null, vspeed: null, voltage: null, current: null, link: null,
        armingStatus: null, prearmMsg: null,
      },
    });
  },

  // ── Pose ─────────────────────────────────────────────────────────────────────
  pose: null,

  applyPose(msg) {
    if (typeof msg.gx !== 'number' || typeof msg.gy !== 'number') return;
    const p = { gx: msg.gx, gy: msg.gy, heading: msg.heading ?? 0 };
    set({ pose: p });
    get().touchData(null);
    get().setAlert('loc', 'ok', 'POSE VALID');
  },

  // ── Map ───────────────────────────────────────────────────────────────────────
  map: { ...DEFAULT_MAP },

  applyMap(msg) {
    set((s) => {
      const m = { ...s.map };
      if (msg.image)  m.image  = msg.image;
      if (msg.cols)   m.cols   = msg.cols;
      if (msg.rows)   m.rows   = msg.rows;
      if (msg.cell)   m.cell   = msg.cell;
      if (msg.bounds) m.bounds = msg.bounds;
      if (msg.source) m.source = String(msg.source).toUpperCase();
      return { map: m };
    });
    get().setAlert('map', 'ok', 'LIVE · ' + (msg.source ?? 'BACKEND').toUpperCase());
    get().touchData(null);
  },

  // ── Survivors ─────────────────────────────────────────────────────────────────
  survivors: defaultSurvivors(),

  applySurvivor(msg) {
    set((s) => {
      const idx = s.survivors.findIndex(
        (x) => x.id === String(msg.id).toUpperCase()
      );
      if (idx === -1) {
        return {
          logs: appendLog(s.logs, `Unknown survivor id: ${msg.id}`, 'WARN'),
        };
      }
      const sv = { ...s.survivors[idx] };
      sv.det = msg.detected !== false;
      if (
        typeof msg.gx === 'number' &&
        typeof msg.gy === 'number' &&
        msg.localised !== false
      ) {
        sv.gx = msg.gx;
        sv.gy = msg.gy;
        sv.loc = true;
      }
      if (msg.conf != null && isFinite(+msg.conf)) sv.conf = +msg.conf;
      sv.seen = msg.t
        ? new Date(msg.t).toTimeString().slice(0, 8)
        : clockText();

      const next = [...s.survivors];
      next[idx] = sv;
      return { survivors: next };
    });
    get().touchData(null);
  },

  // ── Detections ────────────────────────────────────────────────────────────────
  detections: null,

  applyDetections(msg) {
    set({ detections: msg.boxes ?? [] });
  },

  clearDetections() {
    set({ detections: null });
  },

  // ── Mission ───────────────────────────────────────────────────────────────────
  mission: {
    state: 'READY',   // READY|ACTIVE|COMPLETE|FAILED|ABORTED|ABORTING|PENDING|RECOVERY
    stage: 1,         // 1 to 11
    stageName: 'INITIALIZATION',
    stageStatus: 'WAITING', // WAITING|ACTIVE|COMPLETED|FAILED
    stagesStatus: {}, // Record<number, 'WAITING'|'ACTIVE'|'COMPLETED'|'FAILED'>
    stateTitle: 'Ready for mission.',
    stateHelper: 'Waiting for operator start.',
    elapsed: null,     // null when unavailable
    remaining: null,   // null when unavailable
    survivorsCount: null,
    terminationReason: null, // TIMEOUT|OPERATOR ABORT|etc
    recoveryDecision: null,
    recoveryStatus: null,
    recoveryPath: null,    // 'RETURN' | 'ALTERNATE_LANDING' | null
    landingStatus: null,
    stateRevision: null,   // sequence / state_revision from mission manager
    preflight: {
      passed: false,
      fresh: false,
      checks: {},
      reasons: [],
    },
    configValid: true,
    pendingCommand: null, // { cmd, timestamp }
    lastAck: null,        // { cmd, state, reason, timestamp }
  },


  setMissionState(patch) {
    set((s) => ({ mission: { ...s.mission, ...patch } }));
  },

  setCommandPending(cmd) {
    set((s) => ({
      mission: {
        ...s.mission,
        pendingCommand: cmd ? { cmd, timestamp: Date.now() } : null,
      },
    }));
  },

  setCommandAck(ack) {
    set((s) => {
      const pending = s.mission.pendingCommand;
      const isMatchingCmd = !pending || pending.cmd.toLowerCase() === ack.cmd?.toLowerCase();
      const isTerminal = ['ACCEPTED', 'REJECTED', 'COMPLETED', 'FAILED'].includes(ack.state);

      return {
        mission: {
          ...s.mission,
          lastAck: { ...ack, timestamp: Date.now() },
          pendingCommand: isTerminal && isMatchingCmd ? null : s.mission.pendingCommand,
        },
      };
    });
  },

  tickElapsed() {
    set((s) => ({
      mission: {
        ...s.mission,
        elapsed: typeof s.mission.elapsed === 'number' ? s.mission.elapsed + 1 : 1,
      },
    }));
  },


  // ── Alerts ────────────────────────────────────────────────────────────────────
  alerts: defaultAlerts(),
  alertDefs: ALERT_DEFS,

  setAlert(key, level, text) {
    set((s) => ({
      alerts: { ...s.alerts, [key]: { level, text } },
    }));
  },

  // ── Logs ──────────────────────────────────────────────────────────────────────
  logs: loadLogs(),

  addLog(msg, level = 'INFO') {
    set((s) => ({ logs: appendLog(s.logs, msg, level) }));
  },

  clearLogs() {
    set({ logs: [] });
    try { localStorage.removeItem('nidarLogs'); } catch { /* ignore */ }
  },

  // ── Toast ─────────────────────────────────────────────────────────────────────
  toast: { msg: '', visible: false, _t: null },

  showToast(msg) {
    set((s) => {
      if (s.toast._t) clearTimeout(s.toast._t);
      const _t = setTimeout(() => {
        set((s2) => ({ toast: { ...s2.toast, visible: false } }));
      }, 2600);
      return { toast: { msg, visible: true, _t } };
    });
  },
}));

// ── Config persistence ────────────────────────────────────────────────────────
function loadConfig() {
  try {
    const loaded = JSON.parse(localStorage.getItem('nidarCfg') ?? '{}');
    if (loaded.source === 'sim') loaded.source = 'ws';
    return loaded;
  } catch {
    return {};
  }
}

function saveConfig(cfg) {
  try {
    localStorage.setItem('nidarCfg', JSON.stringify(cfg));
  } catch { /* ignore */ }
}

export { ALERT_DEFS };
export default useGcsStore;
