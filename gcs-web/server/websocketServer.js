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
      currentMissionStage = 1;
      broadcast({ type: 'mission', state: 'ACTIVE', stage: 1 });
      break;

    case 'abort':
      broadcast({ type: 'mission', state: 'ABORTED' });
      break;

    case 'sequence':
      if (msg.action === 'next') {
        currentMissionStage = Math.min(4, currentMissionStage + 1);
        broadcast({ type: 'mission', state: 'ACTIVE', stage: currentMissionStage });
      } else if (msg.action === 'reset') {
        currentMissionStage = 1;
        broadcast({ type: 'mission', state: 'READY', stage: 1 });
      } else if (msg.action === 'step') {
        const stageNum = typeof msg.stage === 'number' ? msg.stage : 1;
        currentMissionStage = stageNum;
        broadcast({ type: 'mission', state: 'ACTIVE', stage: stageNum });
      }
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
        sendUdpCommand(msg);

        // 2. Reply to client with acknowledgement packet
        const ackPacket = { type: 'ack', ok: true, cmd: msg.cmd };
        if (socket.readyState === socket.OPEN) {
          socket.send(JSON.stringify(ackPacket));
        }

        // 3. Immediately reflect state updates locally in telemetry / mission broadcasts
        handleCommandStateUpdate(msg);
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
