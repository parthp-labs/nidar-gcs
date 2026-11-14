/**
 * NIDAR GCS — UDP Receiver
 *
 * Listens for UDP broadcast packets from the drone on 0.0.0.0:PORT.
 * Parses JSON and forwards to WebSocket clients via broadcast().
 * Does NOT modify the message schema.
 * No ROS, no drone-side code.
 */

import dgram from 'dgram';
import { broadcast } from './websocketServer.js';

/**
 * Start the UDP listener.
 * @param {number} port  UDP port to bind (default 5005)
 */
export function startUdpReceiver(port) {
  const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });

  socket.on('listening', () => {
    const addr = socket.address();
    console.log(`[UDP] Listening on ${addr.address}:${addr.port}`);
  });

  socket.on('message', (buf, rinfo) => {
    const raw = buf.toString('utf8').trim();

    if (!raw) return;

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      console.warn(`[UDP] Malformed JSON from ${rinfo.address}:${rinfo.port} — ${err.message}`);
      console.warn(`[UDP] Raw (first 120 chars): ${raw.slice(0, 120)}`);
      return;
    }

    if (typeof parsed !== 'object' || parsed === null) {
      console.warn(`[UDP] Unexpected non-object JSON from ${rinfo.address}:${rinfo.port}`);
      return;
    }

    broadcast(parsed);
  });

  socket.on('error', (err) => {
    console.error('[UDP] Socket error:', err.message);
    socket.close();
  });

  socket.bind(port, '0.0.0.0');
}
