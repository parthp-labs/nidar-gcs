/**
 * NIDAR GCS — Server Entry Point
 *
 * Starts the UDP receiver (drone → GCS laptop) and the WebSocket server
 * (GCS laptop → browser dashboards).
 *
 * No ROS, no drone-side code.
 * Configuration via environment variables (see .env.example).
 */

import { startUdpReceiver } from './udpReceiver.js';
import { startWebSocketServer } from './websocketServer.js';

const UDP_PORT = parseInt(process.env.UDP_PORT ?? '5005', 10);
const WS_PORT  = parseInt(process.env.WS_PORT  ?? '9090', 10);
const WS_PATH  = process.env.WS_PATH ?? '/gcs';

console.log('═══════════════════════════════════════════════════');
console.log('  NIDAR GCS Network Backend');
console.log('═══════════════════════════════════════════════════');
console.log(`  UDP listener  : 0.0.0.0:${UDP_PORT}  (drone telemetry)`);
console.log(`  WS server     : ws://localhost:${WS_PORT}${WS_PATH}`);
console.log('═══════════════════════════════════════════════════');

startWebSocketServer(WS_PORT, WS_PATH);
startUdpReceiver(UDP_PORT);

process.on('SIGINT', () => {
  console.log('\n[GCS] Shutting down.');
  process.exit(0);
});
