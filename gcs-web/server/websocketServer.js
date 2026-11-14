/**
 * NIDAR GCS — WebSocket Server
 *
 * Maintains a set of connected dashboard clients.
 * Receives parsed JSON objects from the UDP receiver and broadcasts them to all clients.
 * No ROS, no message mutation — messages pass through as-is.
 */

import { WebSocketServer } from 'ws';

/** @type {Set<import('ws').WebSocket>} */
const clients = new Set();

/** @type {WebSocketServer | null} */
let wss = null;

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
      // Dashboard → server direction is reserved for future use (commands).
      // Currently not forwarded; just log receipt.
      try {
        const msg = JSON.parse(data.toString());
        console.log(`[WS] Received from client (${addr}):`, msg.type ?? '(no type)');
      } catch {
        console.warn(`[WS] Non-JSON message from client ${addr}`);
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
 * @param {object} msgObj  Already-parsed JSON object received from UDP
 */
export function broadcast(msgObj) {
  if (clients.size === 0) return;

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
