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
 * @property {'READY'|'ACTIVE'|'COMPLETE'|'FAILED'|'ABORTED'|'TERMINATED'|'RECOVERY'|string} [state]
 * @property {number} [stage]       - 1 to 11
 * @property {string} [stage_name]  - Stage name
 * @property {'WAITING'|'ACTIVE'|'COMPLETED'|'FAILED'} [status]
 * @property {number} [elapsed]     - Onboard elapsed seconds
 * @property {number} [remaining]   - Onboard remaining seconds
 * @property {number} [survivors_count] - Count of survivors recorded
 * @property {'TIMEOUT'|'OPERATOR ABORT'|string} [termination_reason]
 * @property {string} [recovery_decision]
 * @property {string} [recovery_status]
 * @property {string} [landing_status]
 * @property {{ passed: boolean, checks?: Record<string, boolean>, reasons?: string[], fresh?: boolean }} [preflight]
 * @property {boolean} [config_valid]
 * @property {string} [text]
 */

/**
 * Mission state message from drone mission manager.
 * @typedef {Object} MissionStateMsg
 * @property {'mission_state'} type
 * @property {string} [phase]
 * @property {number} [phase_code]
 * @property {number} [state_revision]
 * @property {boolean} [mission_active]
 * @property {string} [mission_id]
 * @property {string} [status_text]
 * @property {string} [transition_reason]
 * @property {number} [protocol_version]
 * @property {number} [seq]
 * @property {SourceStamp} [source_stamp]
 */

/**
 * Command acknowledgement message.

 * @typedef {Object} AckMsg
 * @property {'ack'} type
 * @property {string} cmd
 * @property {boolean} [ok]
 * @property {'RECEIVED'|'ACCEPTED'|'REJECTED'|'EXECUTING'|'COMPLETED'|'FAILED'|string} [state]
 * @property {string} [reason]
 * @property {string} [text]
 */

/**
 * System event message.
 * @typedef {Object} SystemEventMsg
 * @property {'system_event'} type
 * @property {string} message
 * @property {number} [protocol_version]
 * @property {number} [seq]
 * @property {SourceStamp} [source_stamp]
 * @property {string} [state]
 * @property {number} [state_code]
 * @property {string} [subsystem]
 */

/**
 * Union type of all inbound GCS messages.
 * @typedef {TelemetryMsg|PoseMsg|MapMsg|DetectionsMsg|SurvivorMsg|MissionMsg|MissionStateMsg|AlertMsg|AckMsg|SystemEventMsg} GcsMessage
 */


export {};


