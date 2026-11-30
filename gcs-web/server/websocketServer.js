/**
 * NIDAR GCS — WebSocket Server
 *
 * Maintains a set of connected dashboard clients.
 * Receives parsed JSON objects from the UDP receiver and broadcasts them to all clients.
 * Handles incoming commands from clients, forwards them via UDP, replies with ACKs,
 * and broadcasts immediate state updates for snappy UI responsiveness.
 */

import { WebSocketServer } from 'ws';
import { sendUdpCommand } from './udpReceiver.js';

/** @type {Set<import('ws').WebSocket>} */
const clients = new Set();

/** @type {WebSocketServer | null} */
let wss = null;

let currentMissionStage = 1;

/**
 * Handle immediate local state reflection for snappy UI responsiveness.
 * @param {object} msg Command message object
 */
function handleCommandStateUpdate(msg) {
  switch (msg.cmd) {
    case 'arm':
      broadcast({ type: 'telemetry', armed: true });
      break;

    case 'disarm':
      broadcast({ type: 'telemetry', armed: false });
      break;

    case 'kill':
      broadcast({ type: 'telemetry', armed: false });
      break;

    case 'takeoff':
    case 'start_takeoff':
      broadcast({
        type: 'telemetry',
        armed: true,
        mode: 'GUIDED',
        altitude: typeof msg.altitude === 'number' ? msg.altitude : 1.2,
      });
      break;

    case 'land':
      broadcast({ type: 'telemetry', mode: 'LAND' });
      break;

    case 'hold':
      broadcast({ type: 'telemetry', mode: 'BRAKE' });
      break;

    case 'mode':
      if (msg.mode) {
        broadcast({ type: 'telemetry', mode: msg.mode });
      }
      break;

    case 'start_mission':
    case 'START_MISSION':
      // Forwarded to drone; actual mission state updates will come from drone telemetry
      break;

    case 'abort':
    case 'abort_mission':
    case 'ABORT_MISSION':
      // Forwarded to drone; recovery procedure is decided onboard
      break;

    case 'request_status':
    case 'REQUEST_STATUS':
      // Request status from drone
      break;

    default:
      break;
  }
}

/**
 * Start the WebSocket server.
 * @param {number} port
 * @param {string} path  e.g. '/gcs'
 */
export function startWebSocketServer(port, path) {
  wss = new WebSocketServer({ port, path });

  wss.on('listening', () => {
    console.log(`[WS] WebSocket server listening on ws://0.0.0.0:${port}${path}`);
  });

  wss.on('connection', (socket, req) => {
    const addr = req.socket.remoteAddress ?? 'unknown';
    console.log(`[WS] Client connected: ${addr}  (total: ${clients.size + 1})`);
    clients.add(socket);

    socket.on('message', (data) => {
      let msg;
      try {
        msg = JSON.parse(data.toString());
      } catch {
        console.warn(`[WS] Non-JSON message from client ${addr}`);
        return;
      }

      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'command' && msg.cmd) {
        console.log(`[WS] Command received from client (${addr}):`, msg.cmd);

        // 1. Forward command to drone via UDP
        const sent = sendUdpCommand(msg);

        // 2. Reply to client with acknowledgement packet
        const ackPacket = {
          type: 'ack',
          cmd: msg.cmd,
          request_id: msg.request_id,
          state: sent ? 'ACCEPTED' : 'REJECTED',
          ok: sent,
          reason: sent ? undefined : 'Failed to transmit over UDP',
        };
        if (socket.readyState === socket.OPEN) {
          socket.send(JSON.stringify(ackPacket));
        }

        // 3. Command state update for low-level flight test commands
        handleCommandStateUpdate(msg);
      } else if (msg.type === 'set_mission_config') {
        console.log(`[WS] Config received from client (${addr}):`, msg);

        // Forward configuration message to drone via UDP
        const sent = sendUdpCommand(msg);

        // Reply to client with acknowledgement packet
        const ackPacket = {
          type: 'ack',
          cmd: 'set_mission_config',
          request_id: msg.request_id,
          state: sent ? 'ACCEPTED' : 'REJECTED',
          ok: sent,
          reason: sent ? undefined : 'Failed to transmit over UDP',
        };
        if (socket.readyState === socket.OPEN) {
          socket.send(JSON.stringify(ackPacket));
        }
      } else {
        console.log(`[WS] Received from client (${addr}):`, msg.type ?? '(no type)');
      }
    });

    socket.on('close', () => {
      clients.delete(socket);
      console.log(`[WS] Client disconnected: ${addr}  (total: ${clients.size})`);
    });

    socket.on('error', (err) => {
      console.error(`[WS] Socket error (${addr}):`, err.message);
      clients.delete(socket);
    });
  });

  wss.on('error', (err) => {
    console.error('[WS] Server error:', err.message);
  });
}

/**
 * Broadcast a parsed message object to all connected WebSocket clients.
 * @param {object} msgObj  Already-parsed JSON object received from UDP or local state
 */
export function broadcast(msgObj) {
  if (clients.size === 0) return;

  if (msgObj?.type === 'mission' && typeof msgObj.stage === 'number') {
    currentMissionStage = msgObj.stage;
  } else if (msgObj?.type === 'mission_state' && typeof msgObj.phase_code === 'number') {
    currentMissionStage = msgObj.phase_code;
  }

  const payload = JSON.stringify(msgObj);
  for (const socket of clients) {
    if (socket.readyState === socket.OPEN) {
      socket.send(payload, (err) => {
        if (err) {
          console.error('[WS] Send error:', err.message);
          clients.delete(socket);
        }
      });
    } else {
      clients.delete(socket);
    }
  }
}
