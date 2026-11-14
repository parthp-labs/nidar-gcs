/**
 * WebSocket client singleton.
 *
 * - Connects to the GCS backend at ws://localhost:9090/gcs
 * - Auto-reconnects with exponential backoff (1 s → 10 s max)
 * - Dispatches parsed JSON messages to registered handlers
 * - No ROS, no protocol coupling
 */

/** @type {WebSocket|null} */
let ws = null;

/** @type {ReturnType<typeof setTimeout>|null} */
let reconnectTimer = null;
let reconnectDelay = 1000;
const MAX_DELAY = 10000;

/** @type {string} current target URL */
let currentUrl = '';

/** @type {((msg: object) => void)|null} */
let onMessageCb = null;

/** @type {((state: 'connecting'|'open'|'closed'|'error', url?: string) => void)|null} */
let onStateCb = null;

function notifyState(state, url) {
  onStateCb?.(state, url || currentUrl);
}

function scheduleReconnect() {
  if (reconnectTimer) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    if (currentUrl) doConnect(currentUrl);
  }, reconnectDelay);
  reconnectDelay = Math.min(reconnectDelay * 2, MAX_DELAY);
}

function doConnect(url) {
  if (ws) {
    const old = ws;
    ws = null;
    try { old.close(); } catch { /* ignore */ }
  }

  let w;
  try {
    w = new WebSocket(url);
  } catch (err) {
    console.error('[WS-client] Invalid URL:', err.message);
    notifyState('error');
    return;
  }

  ws = w;
  notifyState('connecting');

  w.onopen = () => {
    if (ws !== w) return;
    reconnectDelay = 1000;
    console.log('[WS-client] Connected to', url);
    notifyState('open');
  };

  w.onmessage = (ev) => {
    if (ws !== w) return;
    try {
      const msg = JSON.parse(ev.data);
      onMessageCb?.(msg);
    } catch (err) {
      console.warn('[WS-client] JSON parse error:', err.message);
    }
  };

  w.onclose = () => {
    if (ws !== w) return;
    console.warn('[WS-client] Disconnected. Reconnecting in', reconnectDelay, 'ms');
    ws = null;
    notifyState('closed');
    scheduleReconnect();
  };

  w.onerror = (e) => {
    if (ws !== w) return;
    console.error('[WS-client] Socket error connecting to', url, e);
    notifyState('error', url);
    // onclose will fire next and handle reconnect
  };
}

/** Connect (or reconnect) to the given WebSocket URL. */
export function connect(url) {
  currentUrl = url;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  reconnectDelay = 1000;
  doConnect(url);
}

/** Disconnect and cancel any pending reconnect. */
export function disconnect() {
  currentUrl = '';
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (ws) {
    const old = ws;
    ws = null;
    try { old.close(); } catch { /* ignore */ }
  }
}

/**
 * Send a JSON-serialisable object to the server.
 * @param {object} obj
 * @returns {boolean} true if sent
 */
export function send(obj) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(obj));
    return true;
  }
  return false;
}

/** Register the message handler. Called once from useWebSocket. */
export function setOnMessage(cb) {
  onMessageCb = cb;
}

/** Register the connection-state handler. Called once from useWebSocket. */
export function setOnState(cb) {
  onStateCb = cb;
}

/** Returns current readyState or -1 if no socket. */
export function readyState() {
  return ws ? ws.readyState : -1;
}
