# NIDAR AirMouse — Ground Control Station

A professional React-based Ground Control Station for the NIDAR AirMouse drone.
Communicates with the drone **exclusively through network interfaces** — no ROS, no drone-side code.

---

## Architecture

```
Drone  ──UDP 5005──►  Node.js backend  ──WebSocket 9090──►  React frontend
        (broadcast)   (gcs-web/server)   (ws://…/gcs)       (Vite + Zustand)

Camera  ──HTTP MJPEG──────────────────────────────────────►  <img> in browser
         (direct, no routing through backend)
```

### Server (`server/`)
| File | Purpose |
|------|---------|
| `index.js` | Entry point, reads env vars, starts both services |
| `udpReceiver.js` | `dgram` socket on `0.0.0.0:5005`, parses JSON, calls broadcast |
| `websocketServer.js` | `ws` server on `:9090/gcs`, multi-client broadcast |

### Frontend (`frontend/src/`)
| Path | Purpose |
|------|---------|
| `services/wsClient.js` | Singleton WS client with auto-reconnect |
| `hooks/useGcsStore.js` | Zustand store — all GCS state |
| `hooks/useWebSocket.js` | Bridges wsClient → store, dispatches all message types |
| `hooks/useStaleness.js` | 3 s stale timeout detector |
| `hooks/useMissionTimer.js` | 1 s mission elapsed clock + SIM steps |
| `components/panels/` | CameraPanel, MapPanel, ControlPanel, StatusPanel, … |
| `components/instruments/` | AttitudeIndicator (SVG), BatteryBar |
| `components/ui/` | MetricRow, StatusLed, Toast, ConfigDialog |

---

## Quick Start

### Prerequisites
- Node.js ≥ 18

### Install
```bash
cd gcs-web
npm install
```

### Configure (optional)
```bash
cp .env.example .env
# Edit .env to set UDP_PORT, WS_PORT, VITE_CAM_URL etc.
```

### Run (server + frontend together)
```bash
npm start
```

Or separately:
```bash
npm run server   # Node.js backend (terminal 1)
npm run dev      # Vite dev server  (terminal 2)
```

Open **http://localhost:5173**

### Production build
```bash
npm run build
# Serve dist/ with any static HTTP server
```

---

## Network Ports

| Port | Protocol | Direction | Purpose |
|------|----------|-----------|---------|
| 5005 | UDP | Drone → GCS laptop | Telemetry broadcast |
| 9090 | WebSocket | Backend → Browser | Forwarded telemetry |
| 8080 | HTTP MJPEG | Drone → Browser | Camera stream (direct) |
| 5173 | HTTP | Dev server | Vite frontend (dev only) |

---

## Configuration

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `UDP_PORT` | `5005` | UDP listening port |
| `WS_PORT` | `9090` | WebSocket server port |
| `WS_PATH` | `/gcs` | WebSocket path |
| `VITE_WS_URL` | `ws://localhost:9090/gcs` | WS URL seen by browser |
| `VITE_CAM_URL` | `http://192.168.1.105:8080/stream` | Default camera URL |
| `VITE_STALE_TIMEOUT_MS` | `3000` | Telemetry stale threshold |

### In-app Config Dialog
Press **Config…** in the Control panel to set:
- Data source: **SIM** (demo) or **LIVE** (WebSocket backend)
- WebSocket URL
- Camera MJPEG stream URL
- Map display options (grid, labels, dim)

Settings persist in `localStorage`.

---

## Message Types (UDP → WebSocket → Frontend)

| `type` | Fields | Handler |
|--------|--------|---------|
| `telemetry` | `mode`, `armed`, `connected`, `heading`, `pitch`, `roll`, `battPct`, `seq` | Updates Status panel |
| `pose` | `gx`, `gy`, `heading` | Updates map pose arrow |
| `map` | `image`, `cols`, `rows`, `cell`, `bounds`, `source` | Updates map panel |
| `detections` | `boxes[]{x,y,w,h,label,conf}` | Draws detection overlays |
| `survivor` | `id`, `detected`, `localised`, `gx`, `gy`, `conf`, `t` | Updates survivor list |
| `mission` | `state`, `stage`, `text` | Updates mission sequence |
| `alert` | `key`, `level`, `text` | Updates alert panel |
| `ack` | `cmd`, `ok`, `text` | Handles command responses |

---

## Test UDP Packet

```bash
echo '{"type":"telemetry","mode":"GUIDED","armed":false,"connected":true,"heading":90,"pitch":2,"roll":-1,"battPct":82,"seq":1}' \
  | nc -u -b 255.255.255.255 5005
```

---

## Notes

- **Start Mission / Abort** are disabled in LIVE mode — command interface not yet implemented on the drone side.
- **Camera** is streamed directly from the drone to the browser via MJPEG `<img src>`. It does not pass through the WebSocket backend.
- **GPS** is N/A for indoor operation. Localisation uses grid coordinates from SLAM.
- `nidar_gcs.html` is preserved unchanged in the project root.
