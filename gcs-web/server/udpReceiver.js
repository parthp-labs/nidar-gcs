/**
 * NIDAR GCS — UDP Receiver & Command Dispatcher
 *
 * Listens for UDP broadcast packets from the drone on 0.0.0.0:PORT.
 * Parses JSON and forwards to WebSocket clients via broadcast().
 * Records drone rinfo to send commands directly over Wi-Fi/UDP.
 * Does NOT modify the message schema.
 * No ROS, no drone-side code.
 */

import dgram from "dgram";
import { broadcast } from "./websocketServer.js";

/** @type {dgram.Socket | null} */
let udpSocket = null;

/** @type {{ address: string, port: number } | null} */
let lastDroneRinfo = null;

/**
 * Start the UDP listener.
 * @param {number} port  UDP port to bind (default 5005)
 */
export function startUdpReceiver(port) {
  udpSocket = dgram.createSocket({ type: "udp4", reuseAddr: true });

  udpSocket.on("listening", () => {
    const addr = udpSocket.address();
    console.log(`[UDP] Listening on ${addr.address}:${addr.port}`);
    try {
      udpSocket.setBroadcast(true);
      console.log("[UDP] Socket broadcast enabled");
    } catch (err) {
      console.warn("[UDP] Could not enable broadcast:", err.message);
    }
  });

  udpSocket.on("message", (buf, rinfo) => {
    // Automatically record drone's remote IP address and port from inbound telemetry
    lastDroneRinfo = { address: rinfo.address, port: rinfo.port };

    const raw = buf.toString("utf8").trim();

    if (!raw) return;

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      console.warn(
        `[UDP] Malformed JSON from ${rinfo.address}:${rinfo.port} — ${err.message}`,
      );
      console.warn(`[UDP] Raw (first 120 chars): ${raw.slice(0, 120)}`);
      return;
    }

    if (typeof parsed !== "object" || parsed === null) {
      console.warn(
        `[UDP] Unexpected non-object JSON from ${rinfo.address}:${rinfo.port}`,
      );
      return;
    }

    broadcast(parsed);
  });

  udpSocket.on("error", (err) => {
    console.error("[UDP] Socket error:", err.message);
    udpSocket.close();
  });

  udpSocket.bind(port, "0.0.0.0");
}

/**
 * Send a UDP command object to the drone.
 * @param {object} cmdObj Command object conforming to specification
 * @returns {boolean}
 */
export function sendUdpCommand(cmdObj) {
  if (!udpSocket) {
    console.error("[UDP] Cannot send command: UDP socket not initialized");
    return false;
  }

  if (!lastDroneRinfo) {
    console.error("[UDP] Cannot send command: No drone telemetry received yet");
    return false;
  }
  const payload = Buffer.from(JSON.stringify(cmdObj));

  const targetHost = lastDroneRinfo.address;
  const targetPort = lastDroneRinfo.port;
  if (!lastDroneRinfo) {
    console.error("[UDP] Cannot send command: No drone telemetry received yet");
    return false;
  }
  udpSocket.send(payload, 0, payload.length, targetPort, targetHost, (err) => {
    const timestamp = new Date().toISOString();
    const packetType = cmdObj.type ?? "command";
    const packetIdentifier = cmdObj.cmd ?? cmdObj.type ?? "packet";

    if (err) {
      console.error(
        `[${timestamp}] [UDP-TX ERROR] Failed to send ${packetIdentifier} (${packetType}) to drone at ${targetHost}:${targetPort}: ${err.message}`,
      );
    } else {
      console.log(
        `[${timestamp}] [UDP-TX] Successfully sent packet to drone at ${targetHost}:${targetPort}`,
      );
      console.log(`  └─ Type   : ${packetType}`);
      console.log(`  └─ Payload: ${JSON.stringify(cmdObj)}`);
    }
  });

  return true;
}
