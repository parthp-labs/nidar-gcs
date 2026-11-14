/**
 * JSDoc type definitions for all GCS message types.
 * These match the drone UDP JSON schema exactly.
 */

/**
 * @typedef {Object} SourceStamp
 * @property {number} sec
 * @property {number} nanosec
 */

/**
 * Telemetry message broadcast by the drone.
 * @typedef {Object} TelemetryMsg
 * @property {'telemetry'} type
 * @property {number} [protocol_version]
 * @property {number} [seq]
 * @property {SourceStamp} [source_stamp]
 * @property {string} [mode]
 * @property {boolean} [armed]
 * @property {boolean} [connected]
 * @property {number} [heading]
 * @property {number} [pitch]
 * @property {number} [roll]
 * @property {number} [battPct]
 * @property {number} [alt]           - future field
 * @property {number} [speed]         - future field
 * @property {number} [voltage]       - future field
 * @property {number} [link]          - future field (link quality %)
 */

/**
 * Drone grid pose message.
 * @typedef {Object} PoseMsg
 * @property {'pose'} type
 * @property {number} gx
 * @property {number} gy
 * @property {number} [heading]
 */

/**
 * Map / occupancy-grid message.
 * @typedef {Object} MapMsg
 * @property {'map'} type
 * @property {string} [image]       - base64 or data-URI
 * @property {number} [cols]
 * @property {number} [rows]
 * @property {number} [cell]        - cell size in metres
 * @property {{x0:number,y0:number,x1:number,y1:number}} [bounds]
 * @property {string} [source]
 */

/**
 * Detection bounding box.
 * @typedef {Object} DetectionBox
 * @property {number} x   - normalised 0–1
 * @property {number} y   - normalised 0–1
 * @property {number} w   - normalised 0–1
 * @property {number} h   - normalised 0–1
 * @property {string} [label]
 * @property {number} [conf]  - 0–1
 */

/**
 * Detections message.
 * @typedef {Object} DetectionsMsg
 * @property {'detections'} type
 * @property {DetectionBox[]} boxes
 */

/**
 * Survivor event message.
 * @typedef {Object} SurvivorMsg
 * @property {'survivor'} type
 * @property {string|number} id
 * @property {boolean} [detected]
 * @property {boolean} [localised]
 * @property {number} [gx]
 * @property {number} [gy]
 * @property {number} [conf]
 * @property {string|number} [t]  - ISO string or epoch ms
 */

/**
 * Mission state message.
 * @typedef {Object} MissionMsg
 * @property {'mission'} type
 * @property {'READY'|'ACTIVE'|'COMPLETE'|'FAILED'|'ABORTED'} state
 * @property {number} [stage]
 * @property {string} [text]
 */

/**
 * System alert message.
 * @typedef {Object} AlertMsg
 * @property {'alert'} type
 * @property {string} key
 * @property {'ok'|'warn'|'crit'|'idle'} [level]
 * @property {string} [text]
 */

/**
 * Command acknowledgement message.
 * @typedef {Object} AckMsg
 * @property {'ack'} type
 * @property {string} cmd
 * @property {boolean} ok
 * @property {string} [text]
 */

/**
 * Union type of all inbound GCS messages.
 * @typedef {TelemetryMsg|PoseMsg|MapMsg|DetectionsMsg|SurvivorMsg|MissionMsg|AlertMsg|AckMsg} GcsMessage
 */

export {};
